import { describe, expect, it } from "vitest";
import { finishedBatchIds, mergeProgress } from "@/modules/screening/hooks/shared/batchLifecycle";

describe("finishedBatchIds", () => {
    it("reports batches that were active and no longer are", () => {
        const prev = { parsing_batch_ids: ["p1", "p2"], scoring_batch_ids: ["s1"] };
        const next = { parsing_batch_ids: ["p2"], scoring_batch_ids: [] };
        expect(finishedBatchIds(prev, next)).toEqual({ parsing: ["p1"], scoring: ["s1"] });
    });

    it("reports nothing on the first load or when nothing changed", () => {
        const next = { parsing_batch_ids: ["p1"], scoring_batch_ids: ["s1"] };
        expect(finishedBatchIds(undefined, next)).toEqual({ parsing: [], scoring: [] });
        expect(finishedBatchIds(next, next)).toEqual({ parsing: [], scoring: [] });
    });
});

describe("mergeProgress", () => {
    const row = (id: string, status: string) => ({ id, status, filename: `${id}.pdf`, url: "" });

    it("keeps resumes that left the in-flight list and marks them done", () => {
        const prev = { resumes: [row("a", "processing"), row("b", "queued"), row("c", "error")], total: 3 };
        const server = { resumes: [row("b", "SCORING_IN_PROGRESS")], total: 1 };
        const merged = mergeProgress(prev, server);
        expect(merged.resumes.map(r => [r.id, r.status])).toEqual([
            ["a", "success"],
            ["b", "SCORING_IN_PROGRESS"],
            ["c", "error"],
        ]);
        expect(merged.total).toBe(3);
        expect(merged.inFlight).toBe(1);
    });

    it("leaves missing resumes alone when the server page was full", () => {
        const prev = { resumes: [row("a", "processing"), row("b", "queued")], total: 2 };
        const merged = mergeProgress(prev, { resumes: [row("a", "processing")], total: 1 }, true);
        expect(merged.resumes.map(r => r.status)).toEqual(["processing", "queued"]);
        expect(merged.inFlight).toBeGreaterThan(0);
    });

    it("uses the server list as-is when there is nothing cached", () => {
        const server = { resumes: [row("a", "queued")], total: 1 };
        expect(mergeProgress(undefined, server)).toEqual({ ...server, inFlight: 1 });
    });

    it("reports zero in flight once the server has nothing left", () => {
        const prev = { resumes: [row("a", "processing")], total: 1 };
        const merged = mergeProgress(prev, { resumes: [], total: 0 });
        expect(merged.inFlight).toBe(0);
        expect(merged.resumes[0].status).toBe("success");
    });
});
