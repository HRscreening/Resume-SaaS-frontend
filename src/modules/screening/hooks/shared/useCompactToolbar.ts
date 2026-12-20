import { useEffect, useState } from "react";

const COMPACT_SCREEN_QUERY = "(width < 1280px)";

export function useCompactToolbar(analysisOpen: boolean): boolean {
  const [smallScreen, setSmallScreen] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.(COMPACT_SCREEN_QUERY).matches === true,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia?.(COMPACT_SCREEN_QUERY);
    if (!mediaQuery) return;

    const update = () => setSmallScreen(mediaQuery.matches);
    update();
    mediaQuery.addEventListener("change", update);
    return () => mediaQuery.removeEventListener("change", update);
  }, []);

  return analysisOpen || smallScreen;
}
