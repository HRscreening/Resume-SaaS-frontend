import { requestStream } from "@/lib/api";

/** Read SSE data frames until the caller returns false or the connection ends. */
export async function readEventStream(
    path: string,
    signal: AbortSignal,
    onData: (data: string) => boolean | void,
) {
    const { body } = await requestStream(path, { signal, headers: { Accept: "text/event-stream" } });
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let data: string[] = [];

    try {
        for (;;) {
            const { value, done } = await reader.read();
            buffer += decoder.decode(value, { stream: !done });
            const lines = buffer.split(done ? /\r\n|\n|\r/ : /\r\n|\n|\r(?!$)/);
            buffer = lines.pop() ?? "";
            for (const line of lines) {
                if (line === "" && data.length) {
                    const frame = data.join("\n");
                    data = [];
                    if (onData(frame) === false) return;
                } else if (line.startsWith("data:")) {
                    data.push(line.slice(5).replace(/^ /, ""));
                } else if (line === "data") {
                    data.push("");
                }
            }
            if (done) return;
        }
    } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
    }
}
