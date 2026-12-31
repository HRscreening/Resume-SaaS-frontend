import JSZip from "jszip";
import { expect, it } from "vitest";
import { ResumeUploadService } from "./resumeUpload.service";
import type { StorageService } from "./storage.service";

it("prepares the resumes inside a ZIP as individual staging objects", async () => {
    const zip = new JSZip();
    zip.file("candidates/Resume.PDF", "%PDF-example");
    zip.file("candidate.docx", "document bytes");
    zip.file("__MACOSX/._Resume.PDF", "metadata");
    zip.file("readme.txt", "notes");
    const archive = new File([await zip.generateAsync({ type: "arraybuffer" })], "resumes.zip");
    const service = new ResumeUploadService({} as StorageService);

    const staged = await service.prepareResumes([archive], "screening", "actor");

    expect(staged.map(({ file }) => file.name)).toEqual(["Resume.PDF", "candidate.docx"]);
    expect(staged[0].path).toMatch(/^actor\/screening\/[\da-f]+\.pdf$/);
    expect(await staged[0].file.text()).toBe("%PDF-example");
});
