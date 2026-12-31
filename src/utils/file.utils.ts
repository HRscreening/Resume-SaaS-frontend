import { v7 as uuidv7 } from "uuid";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const resumeMimeTypes: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function extractExtension(filename: string) {
    const index = filename.lastIndexOf(".");
    return index === -1 ? "" : filename.slice(index + 1).toLowerCase();
}

export function generateStoragePath(filename: string, screeningId: string, actorId: string) {
    const id = uuidv7().replace(/-/g, "");
    return `${actorId}/${screeningId}/${id}.${extractExtension(filename)}`;
}

export function validateResume(file: File): string {
    const extension = extractExtension(file.name);
    if (!Object.hasOwn(resumeMimeTypes, extension)) {
        throw new Error(`${file.name}: Choose a PDF, DOC, or DOCX file.`);
    }
    if (file.size === 0 || file.size > MAX_RESUME_BYTES) {
        throw new Error(`${file.name}: The file must contain data and be at most 5 MiB.`);
    }
    return resumeMimeTypes[extension];
}
