import { getResumeFileUrl } from "@/lib/api";
import { assertWritable } from "@/lib/accountSession";
import { getAccessToken, getCachedUser } from "@/lib/auth";
import type { StorageService } from "@/lib/services/storage/storage.service";
import { extractExtension, generateStoragePath, validateResume } from "@/utils/file.utils";

type StagedResume = {
    file: File;
    path: string;
    uploaded: boolean;
};

export class ResumeUploadService {
    constructor(private readonly storage: StorageService) { }

    async prepareResumes(files: File[], screeningId: string, actorId: string): Promise<StagedResume[]> {
        const resumes = files.length === 1 && extractExtension(files[0].name) === "zip"
            ? await this.extractResumes(files[0])
            : files;

        return resumes.map(file => {
            const contentType = validateResume(file);
            return {
                file: file.type === contentType ? file : new File([file], file.name, { type: contentType }),
                path: generateStoragePath(file.name, screeningId, actorId),
                uploaded: false,
            };
        });
    }

    private async extractResumes(archive: File): Promise<File[]> {
        const JSZip = (await import("jszip")).default;
        const zip = await JSZip.loadAsync(await archive.arrayBuffer());
        const resumes: File[] = [];

        for (const entry of Object.values(zip.files)) {
            const parts = entry.name.split("/");
            const filename = parts.at(-1);
            if (entry.dir || !filename || parts.some(part => part.startsWith(".") || part === "__MACOSX")) continue;
            if (!["pdf", "doc", "docx"].includes(extractExtension(filename))) continue;

            const blob = await entry.async("blob");
            const file = new File([blob], filename);
            validateResume(file);
            resumes.push(file);
        }

        if (!resumes.length) throw new Error("The ZIP archive is empty or contains no PDF, DOC, or DOCX resumes.");
        return resumes;
    }

    async stageResumes(resumes: StagedResume[], screeningId: string) {
        assertWritable(`/api/v1/application/${screeningId}/add-applications`, "POST");
        await getAccessToken();
        const actor = getCachedUser();
        if (!actor || resumes.some(resume => !resume.path.startsWith(`${actor.id}/${screeningId}/`))) {
            throw new Error("Sign in again to upload resumes.");
        }

        const results = await Promise.allSettled(resumes.filter(resume => !resume.uploaded).map(async resume => {
            await this.storage.upload(resume.path, resume.file);
            resume.uploaded = true;
        }));
        const failure = results.find(result => result.status === "rejected");
        if (failure) throw failure.reason;

        return resumes.map(({ file, path }) => ({ fileName: file.name, path }));
    }

    async generateSignedUrls(path: string, screeningId: string): Promise<string> {
        return getResumeFileUrl(screeningId, path);
    }

    async downloadResume(path: string, fileName: string, screeningId: string): Promise<void> {
        const signedUrl = await getResumeFileUrl(screeningId, path);
        const response = await fetch(signedUrl);
        if (!response.ok) throw new Error("Failed to download resume");

        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
    }
}
