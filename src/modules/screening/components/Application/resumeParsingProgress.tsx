import { useEffect, useState } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleAlert } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { ApiError } from "@/lib/api";
import { readEventStream } from "@/lib/eventStream";
import { getActiveParsings } from "@/modules/screening/apis/getActiveParsings";
import { PendingResumeRow } from "@/modules/screening/components/shared/ProcessingResumeRow";
import { settleFinishedBatches } from "@/modules/screening/hooks/shared/batchLifecycle";
import { useActiveParsingBatches, useParsingProgress } from "@/modules/screening/hooks/shared/parsing.hook";
import type { ParsingEvent, ParsingIngestion } from "@/modules/screening/types/progress.type";
import { applyParsingEvent, mergeParsingRows, type ParsingProgress } from "@/modules/screening/utils/parsingProgress";
import { ResumeParsingQueryKeys } from "@/modules/shared/queryKeys/screeningQueryKeys";

const COMPLETED_BATCH_DISPLAY_MS = 5000;

function SubmittedRows({ rows }: { rows: ParsingIngestion[] }) {
    return (
        <ul className="max-h-72 divide-y divide-[#E8E5DF] overflow-y-auto border-t border-[#E8E5DF]">
            {rows.map(row => (
                <li key={row.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                    <div className="min-w-0">
                        <p className="truncate font-medium" title={row.filename}>{row.filename}</p>
                        {row.error_msg && <p className="mt-1 text-xs text-[#737373]">{row.error_msg}</p>}
                    </div>
                    <span className="shrink-0 text-xs font-semibold text-[#525252]">Submitted</span>
                </li>
            ))}
        </ul>
    );
}

function ParsingBatch({ screeningId, batchId }: { screeningId: string; batchId: string }) {
    const client = useQueryClient();
    const { data: progress } = useParsingProgress(screeningId, batchId);
    const complete = progress?.complete ?? false;
    const waiting = useQuery({
        queryKey: [...ResumeParsingQueryKeys.batch(screeningId, batchId), "waiting"],
        queryFn: ({ signal }) => getActiveParsings(screeningId, batchId, signal),
        enabled: !complete,
        refetchOnWindowFocus: false,
    });
    const [connection, setConnection] = useState<"connecting" | "live" | "reconnecting" | "unavailable">("connecting");
    const [retry, setRetry] = useState(0);
    const [expandedItem, setExpandedItem] = useState("");

    useEffect(() => {
        if (!complete) return;
        const timer = setTimeout(() => {
            client.setQueryData<string[]>(ResumeParsingQueryKeys.batches(screeningId),
                batches => batches?.filter(id => id !== batchId),
            );
        }, COMPLETED_BATCH_DISPLAY_MS);
        return () => clearTimeout(timer);
    }, [batchId, client, complete, screeningId]);

    useEffect(() => {
        if (complete) return;
        const controller = new AbortController();
        const { signal } = controller;
        const key = ResumeParsingQueryKeys.batch(screeningId, batchId);
        let timer: ReturnType<typeof setTimeout> | undefined;
        let delay = 1000;

        async function connect() {
            try {
                await readEventStream(`/api/v1/application/${screeningId}/subscribe-parsing-events/${batchId}`, signal, data => {
                    if (signal.aborted) return false;
                    let event: ParsingEvent;
                    try {
                        event = JSON.parse(data);
                    } catch {
                        return;
                    }
                    if (!event || typeof event !== "object") return;
                    if (event.type === "Parsing_Batch_Snapshot") {
                        if (event.batch_id !== batchId || !Array.isArray(event.ingestions)) return;
                        delay = 1000;
                        setConnection("live");
                    } else if (event.type === "Parsing") {
                        if (!Array.isArray(event.ingestion_ids)) return;
                    } else if (event.type !== "Parsing_Batch_Complete" || event.batch_id !== batchId) {
                        return;
                    }

                    client.setQueryData<ParsingProgress>(key, old => applyParsingEvent(old ?? { rows: [] }, event));
                    if (event.type === "Parsing_Batch_Complete") {
                        setExpandedItem("");
                        settleFinishedBatches(client, screeningId, { parsing: [batchId], scoring: [] });
                        void client.invalidateQueries({ queryKey: ResumeParsingQueryKeys.active(screeningId), exact: true });
                        return false;
                    }
                });
            } catch (error) {
                if (signal.aborted) return;
                if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
                    setConnection("unavailable");
                    return;
                }
            }

            if (signal.aborted || client.getQueryData<ParsingProgress>(key)?.complete) return;
            setConnection("reconnecting");
            timer = setTimeout(() => void connect(), delay);
            delay = Math.min(delay * 2, 15_000);
        }

        void connect();
        return () => {
            controller.abort();
            clearTimeout(timer);
        };
    }, [batchId, client, complete, retry, screeningId]);

    const snapshot = progress?.snapshot;
    const rows = snapshot ? progress.rows : mergeParsingRows(progress?.rows ?? [], waiting.data?.resumes ?? []);
    const total = snapshot?.total_files;
    const parsed = complete && snapshot ? snapshot.parsed_count
        : Math.max(snapshot?.parsed_count ?? 0, rows.filter(row => row.phase === "completed").length);
    const failed = complete && snapshot ? snapshot.failed_count
        : Math.max(snapshot?.failed_count ?? 0, rows.filter(row => row.phase === "failed").length);
    const processed = total === undefined ? parsed + failed : Math.min(total, parsed + failed);
    const percent = total ? Math.round((processed / total) * 100) : 0;
    const parsing = rows.filter(row => ["parsing", "retrying", "finalizing"].includes(row.phase)).length;
    const queued = rows.filter(row => row.phase === "waiting" || row.phase === "pending").length;
    const summary = [
        !complete && parsing > 0 ? `${parsing} parsing` : null,
        complete || parsed > 0 ? `${parsed} parsed` : null,
        !complete && queued > 0 ? `${queued} queued` : null,
        complete || failed > 0 ? `${failed} failed` : null,
    ].filter(Boolean).join(" · ");

    return (
        <Accordion type="single" collapsible value={expandedItem} onValueChange={setExpandedItem}
            className="w-full overflow-hidden rounded-2xl border border-[#E8E5DF] bg-white">
            <AccordionItem value="progress" className="border-0">
                <AccordionTrigger className="w-full p-4 text-left transition-colors hover:bg-[#FAFAF8] hover:no-underline [&>svg]:mr-4 [&>svg]:size-5">
                    <span className="flex w-full min-w-0 items-center gap-4 pr-2">
                        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center">
                            {complete ? <Check className="size-5 text-[#0F0F0F]" /> : connection === "unavailable" ? (
                                <CircleAlert className="size-5 text-[#737373]" />
                            ) : <span className="size-8 rounded-full border-2 border-[#0F0F0F] border-t-transparent motion-safe:animate-spin" />}
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="mb-1.5 flex items-center justify-between">
                                <span className="text-sm font-semibold text-neutral-800">
                                    {total === undefined ? "Resume parsing" : `${complete ? "Parsing complete" : "Parsing"}: ${processed} of ${total} processed`}
                                </span>
                                {total !== undefined && <span className="ml-4 shrink-0 text-sm font-bold text-[#0F0F0F]">{percent}%</span>}
                            </span>
                            <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-[#E8E5DF]">
                                <span className="block h-full rounded-full bg-[#0F0F0F] motion-safe:transition-[width] motion-safe:duration-700 motion-safe:ease-out" style={{ width: `${percent}%` }} />
                            </span>
                            <span className="mt-1.5 block truncate text-xs text-[#A0A0A0]">{summary || "Parsing Resumes..."}</span>
                        </span>
                    </span>
                </AccordionTrigger>
                {!complete && connection !== "live" && (
                    <p role="status" className="px-4 pb-3 text-sm text-[#525252]">
                        {connection === "connecting" && "Connecting to parsing progress…"}
                        {connection === "reconnecting" && "Reconnecting to parsing progress…"}
                        {connection === "unavailable" && <>
                            Parsing progress is unavailable. <button type="button" className="underline" onClick={() => {
                                setConnection("connecting");
                                setRetry(attempt => attempt + 1);
                            }}>Reconnect</button>
                        </>}
                    </p>
                )}
                <AccordionContent className="border-t border-[#E8E5DF] [&>div]:pb-0">
                    <ul className="max-h-80 divide-y divide-[#E8E5DF] overflow-y-auto">
                        {rows.map(row => (
                            <li key={row.id}>
                                <PendingResumeRow file={{ filename: row.filename, status: row.phase }} type="Parsing" errorMessage={row.error_msg} />
                            </li>
                        ))}
                    </ul>
                    {complete && rows.some(row => row.phase === "failed") && (
                        <p className="px-4 py-3 text-xs text-[#525252]">To retry a recoverable failure, add the same file again.</p>
                    )}
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}

export default function ResumeParsingProgress({ screeningId }: { screeningId: string }) {
    const active = useActiveParsingBatches(screeningId);
    const { data: batches = [] } = useQuery<string[]>({
        queryKey: ResumeParsingQueryKeys.batches(screeningId), queryFn: skipToken,
    });
    const { data: submitted } = useParsingProgress(screeningId, null);
    if (!batches.length && !submitted?.rows.length && !active.isError) return null;

    return (
        <section aria-label="Resume uploads" className="my-3 space-y-3">
            {active.isError && <p role="alert" className="text-sm text-[#525252]">
                Unable to load active parsing batches. <button type="button" className="underline" onClick={() => void active.refetch()}>Retry</button>
            </p>}
            {submitted?.rows.length ? <div className="rounded-xl border border-[#E8E5DF] bg-white">
                <h2 className="px-4 py-3 text-sm font-semibold">Submitted resumes</h2>
                <SubmittedRows rows={submitted.rows} />
            </div> : null}
            {[...batches].reverse().map(batchId => <ParsingBatch key={batchId} screeningId={screeningId} batchId={batchId} />)}
        </section>
    );
}
