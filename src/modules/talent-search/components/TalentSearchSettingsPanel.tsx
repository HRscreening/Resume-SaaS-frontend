import { useAccount } from "@/hooks/useAccount";
import { cn } from "@/lib/utils";
import { errorText } from "../logic";
import { useSetHidePhotos, useTalentSettings } from "../api";

export const TALENT_SEARCH_ENABLED = import.meta.env.VITE_TALENT_SEARCH_LITE === "1";

// Owner-only: members never see the section, and the API refuses their writes anyway.
export function TalentSearchSettingsPanel() {
  const { canWrite } = useAccount();
  if (!TALENT_SEARCH_ENABLED || !canWrite) return null;
  return <HidePhotosSetting />;
}

function HidePhotosSetting() {
  const settings = useTalentSettings();
  const setHidePhotos = useSetHidePhotos();
  const on = settings.data?.hide_photos ?? false;
  const error = settings.error ?? setHidePhotos.error;
  return (
    <div className="mt-10">
      <h2 className="text-xl font-bold text-[#0F0F0F] mb-6">Talent search</h2>
      <div className="bg-white rounded-2xl border border-[#E8E5DF] p-5 flex items-start justify-between gap-4">
        <div>
          <p id="hide-photos-label" className="text-sm font-medium text-[#0F0F0F]">Hide candidate photos</p>
          <p className="text-xs text-[#737373] mt-1">Show initials instead of profile photos in search results, the pool and candidate details. Applies to everyone on this account.</p>
          {error && <p role="alert" className="text-sm text-red-600 mt-2">{errorText(error)}</p>}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-labelledby="hide-photos-label"
          disabled={settings.isLoading || setHidePhotos.isPending}
          onClick={() => setHidePhotos.mutate(!on)}
          className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50", on ? "bg-[#0F0F0F]" : "bg-[#D4D1CB]")}
        >
          <span className={cn("absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform", on && "translate-x-5")} />
        </button>
      </div>
    </div>
  );
}
