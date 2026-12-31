import { expect, it, vi } from "vitest";
import { request } from "@/lib/api";
import { addApplications } from "@/modules/screening/apis/addApplications";

vi.mock("@/lib/api", () => ({ request: vi.fn() }));

it.each([false, true])("posts staged resumes with screen_all set to %s", async screen_all => {
    const resumes = [{ fileName: "resume.pdf", path: "actor/screening/unique.pdf" }];
    await addApplications({ resumes, screening_id: "screening", screen_all });

    expect(request).toHaveBeenLastCalledWith("/api/v1/application/screening/add-applications", {
        method: "POST",
        body: JSON.stringify({ resumes, screen_all }),
    });
});
