import { describe, expect, it } from "vitest";
import type { ParsingIngestion } from "@/modules/screening/types/progress.type";
import { applyParsingEvent, mergeParsingRows } from "@/modules/screening/utils/parsingProgress";

const row = (id: string): ParsingIngestion => ({ id, filename: "resume.pdf", phase: "waiting", revision: 0, parse_revision: 1 });
const parsing = {
    type: "Parsing" as const, ingestion_ids: ["a", "b"], phase: "parsing",
    revision: null, parse_revision: 2, application_id: null, message: null,
};

describe("resume parsing progress", () => {
    it("applies shared updates to every ingestion and drops stale progress", () => {
        const progress = applyParsingEvent({ rows: [row("a"), row("b"), row("c")] }, parsing);
        expect(progress.rows.map(item => item.phase)).toEqual(["parsing", "parsing", "waiting"]);
        expect(applyParsingEvent(progress, { ...parsing, phase: "retrying", parse_revision: 1 })).toEqual(progress);
        expect(applyParsingEvent(progress, { ...parsing, phase: "retrying", revision: 0, parse_revision: null })).toEqual(progress);
    });

    it("keeps final application identity while loading a stale snapshot and uses the final snapshot counts", () => {
        const progress = applyParsingEvent({ rows: [row("a")] }, {
            ...parsing, ingestion_ids: ["a"], phase: "completed", revision: 1, parse_revision: null,
            application_id: "application-a",
        });
        const snapshot = applyParsingEvent(progress, {
            type: "Parsing_Batch_Snapshot", batch_id: "batch", status: "completed",
            ingestions: [row("a")], total_files: 2, parsed_count: 1, failed_count: 1,
        });
        const complete = applyParsingEvent(snapshot, { type: "Parsing_Batch_Complete", batch_id: "batch" });
        expect(complete.complete).toBe(true);
        expect(complete.snapshot).toEqual({ total_files: 2, parsed_count: 1, failed_count: 1 });
        expect(complete.rows[0]).toMatchObject({ phase: "completed", application_id: "application-a" });
    });

    it("keeps missing waiting-list rows at their last reported phase", () => {
        expect(mergeParsingRows([row("a")], [row("b")])).toEqual([row("a"), row("b")]);
    });
});
