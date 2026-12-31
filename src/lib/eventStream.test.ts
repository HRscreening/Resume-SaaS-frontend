import { afterEach, describe, expect, it, vi } from "vitest";
import { readEventStream } from "./eventStream";

vi.mock("@/lib/auth", () => ({ getAccessToken: async () => "test-session" }));

afterEach(() => vi.unstubAllGlobals());

describe("readEventStream", () => {
    it("authenticates and reads split SSE frames, then cancels on completion", async () => {
        const encoder = new TextEncoder();
        const cancel = vi.fn();
        const body = new ReadableStream({
            start(controller) {
                for (const chunk of [": ping\r\n\r\n", 'data: {"type":\r', '\ndata: "Parsing"}\r\n\r', '\ndata: complete\n\n']) {
                    controller.enqueue(encoder.encode(chunk));
                }
            },
            cancel,
        });
        const fetch = vi.fn(async (_url: string, _options: RequestInit) => new Response(body));
        vi.stubGlobal("fetch", fetch);
        const frames: string[] = [];
        const { signal } = new AbortController();

        await readEventStream("/batch", signal, frame => {
            frames.push(frame);
            return frame !== "complete";
        });

        const [, options] = fetch.mock.calls[0];
        expect(new Headers(options.headers).get("Authorization")).toBe("Bearer test-session");
        expect(options.signal).toBe(signal);
        expect(frames).toEqual(['{"type":\n"Parsing"}', "complete"]);
        expect(cancel).toHaveBeenCalledOnce();
    });
});
