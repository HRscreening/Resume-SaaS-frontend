import { useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { AnalyticsEvent, useAnalytics } from "@/analytics";
import { ApiError } from "@/lib/api";
import { resumeUploadService } from "@/lib/services/storage";
import { useErrorToast } from "@/lib/useErrorToast";
import { useAddApplicationsMutation } from "@/modules/screening/hooks/application/queries/application.hook";
import { extractExtension, validateResume } from "@/utils/file.utils";

interface UploadResumesProps {
    screening_id: string;
    user_id: string;
    setShowUploadMore: (show: boolean) => void;
}

export default function UploadResumes({ screening_id, user_id, setShowUploadMore }: UploadResumesProps) {
    const [files, setFiles] = useState<File[]>([]);
    const [screenAll, setScreenAll] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragActive, setDragActive] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const inProgress = useRef(false);
    const staged = useRef<Awaited<ReturnType<typeof resumeUploadService.prepareResumes>> | null>(null);
    const { mutateAsync: submitResumes } = useAddApplicationsMutation();
    const analytics = useAnalytics();
    const showError = useErrorToast();

    function pickFiles(picked: FileList | null) {
        if (!picked?.length || inProgress.current) return;
        const valid: File[] = [];
        const invalid: string[] = [];
        for (const file of Array.from(picked)) {
            try {
                if (extractExtension(file.name) !== "zip") validateResume(file);
                valid.push(file);
            } catch (error) {
                if (error instanceof Error) invalid.push(error.message);
            }
        }
        const selection = [...files, ...valid];
        if (selection.length > 1 && selection.some(file => extractExtension(file.name) === "zip")) {
            setError("Choose one ZIP archive or one or more PDF, DOC, or DOCX files.");
            return;
        }
        setError(invalid.length ? invalid.join(" ") : null);
        if (valid.length) {
            staged.current = null;
            setFiles(selection);
            setShowUploadMore(true);
        }
    }

    async function handleUpload() {
        if (!files.length || inProgress.current) return;
        if (!user_id) {
            setError("Sign in to upload resumes.");
            return;
        }

        inProgress.current = true;
        setUploading(true);
        setError(null);
        setShowUploadMore(true);
        try {
            // Retrying intake for this selection reuses the keys. Selecting the
            // file again after a failed ingestion starts a fresh staged upload.
            staged.current ??= await resumeUploadService.prepareResumes(files, screening_id, user_id);
            const resumes = await resumeUploadService.stageResumes(staged.current, screening_id);
            await submitResumes({ resumes, screening_id, screen_all: screenAll });

            analytics.track(AnalyticsEvent.RESUME_UPLOADED, { screeningId: screening_id, fileCount: resumes.length });
            toast.success("Resumes submitted");
            staged.current = null;
            setFiles([]);
            setShowUploadMore(false);
        } catch (error) {
            if (error instanceof ApiError && error.status === 409) {
                setError("A parsing batch is already running. Submit these files again when it finishes.");
            } else {
                const message = error instanceof Error ? error.message : "Upload failed. Please try again.";
                setError(message);
                showError(error, message);
            }
        } finally {
            inProgress.current = false;
            setUploading(false);
        }
    }

    return (
        <div>
            <div className="bg-white rounded-2xl border border-[#E8E5DF] p-6">
                <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-semibold text-[#0F0F0F]">Add resumes</h2>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F0EDE8] border border-[#D4D4D4] text-xs font-semibold text-[#404040] tracking-wide">.ZIP · .PDF · .DOC · .DOCX</span>
                        </div>
                        <p className="text-xs text-[#737373] mt-1">Upload a ZIP archive or one-or-more PDF/DOCX files. New resumes are scored and re-ranked against all existing candidates.</p>
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-medium text-[#404040] whitespace-nowrap">
                                Screen all
                            </span>
                            <button
                                type="button"
                                role="switch"
                                aria-checked={screenAll}
                                aria-label="Screen all"
                                disabled={uploading}
                                onClick={() => setScreenAll((enabled) => !enabled)}
                                className={`relative h-6 w-11 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${screenAll ? "bg-[#0F0F0F]" : "bg-[#D4D1CB]"}`}
                            >
                                <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${screenAll ? "translate-x-5" : ""}`} />
                            </button>
                        </div>
                        <button
                            type="button"
                            aria-label="Close add resumes"
                            disabled={uploading}
                            onClick={() => setShowUploadMore(false)}
                            className="h-7 w-7 rounded-lg hover:bg-[#F5F3EE] flex items-center justify-center text-[#737373] shrink-0"
                        >
                            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
                        </button>
                    </div>
                </div>
                {error && (
                    <div role="alert" className="mt-3 mb-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
                )}
                <input ref={input} type="file" disabled={uploading} accept=".zip,.pdf,.doc,.docx" multiple className="hidden"
                    onChange={(e) => { pickFiles(e.target.files); e.target.value = ""; }} />
                <div className="mt-4" data-guide="application_upload_card">
                    {files.length > 0 ? (
                        <div className="border border-[#D4D4D4] rounded-2xl p-4 bg-[#FAFAF8]">
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-xs font-semibold text-[#404040] uppercase tracking-wide">
                                    {files.length === 1 && files[0].name.toLowerCase().endsWith(".zip")
                                        ? "ZIP archive selected"
                                        : `${files.length} file${files.length === 1 ? "" : "s"} selected`}
                                </p>
                                <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => input.current?.click()}
                                    className="text-xs font-medium text-[#C85A17] hover:underline"
                                >
                                    Add more
                                </button>
                            </div>
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {files.map((f, idx) => {
                                    const lower = f.name.toLowerCase();
                                    const kind = lower.endsWith(".zip") ? "ZIP" : lower.endsWith(".pdf") ? "PDF" : "Word";
                                    const sizeStr = f.size > 1024 * 1024
                                        ? `${(f.size / 1024 / 1024).toFixed(1)} MB`
                                        : `${(f.size / 1024).toFixed(0)} KB`;
                                    return (
                                        <div key={`${f.name}_${f.size}_${idx}`} className="flex items-center gap-3 bg-white border border-[#E8E5DF] rounded-xl px-3 py-2">
                                            <div className="h-8 w-8 rounded-lg bg-[#FBF1E7] flex items-center justify-center shrink-0">
                                                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="#C85A17" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M4 18h12M4 2h8l4 4v12" /><path d="M12 2v5h5" />
                                                </svg>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-[#0F0F0F] truncate">{f.name}</p>
                                                <p className="text-xs text-[#737373]">{sizeStr} · {kind}</p>
                                            </div>
                                            <button
                                                type="button"
                                                disabled={uploading}
                                                onClick={() => {
                                                    staged.current = null;
                                                    setFiles(previous => previous.filter((_, index) => index !== idx));
                                                }}
                                                className="h-7 w-7 rounded-lg text-[#A0A0A0] hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 transition-colors"
                                                aria-label={`Remove ${f.name}`}
                                            >
                                                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 2l8 8M10 2l-8 8" /></svg>
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Desktop dropzone. */}
                            <button
                                type="button"
                                disabled={uploading}
                                onDragOver={(e) => { e.preventDefault(); if (!uploading) setDragActive(true); }}
                                onDragLeave={() => setDragActive(false)}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    setDragActive(false);
                                    pickFiles(e.dataTransfer.files);
                                }}
                                onClick={() => input.current?.click()}
                                className={`hidden w-full md:block border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${dragActive ? "border-[#C85A17] bg-[#C85A1708]" : "border-[#D4D4D4] hover:border-[#A0A0A0] hover:bg-[#F5F3EE]"
                                    }`}
                            >
                                <span className="h-10 w-10 rounded-full bg-[#F5F3EE] border border-[#D4D4D4] flex items-center justify-center mx-auto mb-3">
                                    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#737373" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v10M6 7l4-4 4 4" /><path d="M3 15h14" /></svg>
                                </span>
                                <span className="block text-sm font-medium text-[#0F0F0F] mb-1">Drop files here</span>
                                <span className="block text-xs text-[#737373]">or click to browse</span>
                                <span className="block text-xs font-semibold text-[#A0A0A0] mt-2 uppercase tracking-wide">ZIP archive · or one-or-more PDF/DOC/DOCX</span>
                            </button>

                            {/* Mobile tap-to-pick. Same input. */}
                            <div className="md:hidden">
                                <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => input.current?.click()}
                                    className="w-full flex flex-col items-center gap-2 p-5 rounded-2xl border-2 border-dashed border-[#D4D4D4] bg-white hover:bg-[#F5F3EE] active:bg-[#EAE7DF] transition-colors"
                                >
                                    <span className="h-9 w-9 rounded-full bg-[#F5F3EE] border border-[#D4D4D4] flex items-center justify-center">
                                        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="#737373" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 3v10M6 7l4-4 4 4" /><path d="M3 15h14" /></svg>
                                    </span>
                                    <span className="text-sm font-semibold text-[#0F0F0F]">Add a resume</span>
                                    <span className="text-xs text-[#737373]">PDF or DOCX</span>
                                </button>
                                <p className="mt-2 text-xs text-[#737373] text-center">
                                    Bulk upload (ZIP, many files) works best on a desktop browser.
                                </p>
                            </div>
                        </>
                    )}
                </div>
                <button
                    type="button"
                    onClick={() => void handleUpload()}
                    disabled={files.length === 0 || uploading}
                    className="mt-4 w-full h-10 bg-[#0F0F0F] text-white text-sm font-medium rounded-xl hover:bg-[#1C1C1C] disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                    {uploading && <span className="h-3.5 w-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />}
                    {uploading ? "Uploading…" : "Add Resumes"}
                </button>
            </div>
        </div>
    );
}
