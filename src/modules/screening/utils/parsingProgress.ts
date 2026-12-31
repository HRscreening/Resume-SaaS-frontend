import type { ParsingBatchSnapshot, ParsingEvent, ParsingIngestion } from "@/modules/screening/types/progress.type";

export type ParsingProgress = {
    rows: ParsingIngestion[];
    snapshot?: Pick<ParsingBatchSnapshot, "total_files" | "parsed_count" | "failed_count">;
    complete?: boolean;
};

const version = (revision?: number | null) => revision ?? -1;
const isTerminal = (phase: string) => phase === "completed" || phase === "failed";

export function mergeParsingRows(
    previous: ParsingIngestion[], incoming: ParsingIngestion[], fullSnapshot = false,
): ParsingIngestion[] {
    const oldRows = new Map(previous.map(row => [row.id, row]));
    const rows = fullSnapshot ? new Map<string, ParsingIngestion>() : new Map(oldRows);

    for (const row of incoming) {
        const old = oldRows.get(row.id);
        if (!old) {
            rows.set(row.id, row);
            continue;
        }
        const ingestionChange = version(row.revision) - version(old.revision);
        const parseChange = version(row.parse_revision) - version(old.parse_revision);
        // Intake rows have no revisions. A repeated POST can supply the filename
        // but cannot move a row back from a state already reported by the worker.
        const stale = ingestionChange < 0 || (ingestionChange === 0 && parseChange < 0);
        rows.set(row.id, stale ? old : {
            ...old,
            ...row,
            parse_revision: parseChange < 0 ? old.parse_revision : row.parse_revision,
        });
    }

    return [...rows.values()];
}

export function applyParsingEvent(progress: ParsingProgress, event: ParsingEvent): ParsingProgress {
    switch (event.type) {
        case "Parsing_Batch_Snapshot": {
            const { total_files, parsed_count, failed_count } = event;
            return {
                ...progress,
                rows: mergeParsingRows(progress.rows, event.ingestions, true),
                snapshot: { total_files, parsed_count, failed_count },
            };
        }
        case "Parsing": {
            const ids = new Set(event.ingestion_ids);
            const rows = progress.rows.map(row => {
                if (!ids.has(row.id)) return row;
                if (event.revision != null) {
                    if (event.revision <= version(row.revision)) return row;
                    return {
                        ...row,
                        phase: event.phase,
                        revision: event.revision,
                        application_id: event.application_id,
                        error_msg: event.message,
                    };
                }
                if (isTerminal(row.phase) || version(event.parse_revision) <= version(row.parse_revision)) return row;
                return { ...row, phase: event.phase, parse_revision: event.parse_revision };
            });
            return { ...progress, rows };
        }
        case "Parsing_Batch_Complete":
            return { ...progress, complete: true };
        default:
            return progress;
    }
}
