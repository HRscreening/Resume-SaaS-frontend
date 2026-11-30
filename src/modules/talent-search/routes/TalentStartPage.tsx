import { useEffect } from "react";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useSearch } from "../api";
import { legacyTarget } from "../flow";

const route = getRouteApi("/app-layout/talent-search");

// Placeholder start screen. A legacy ?id= link is resolved here and redirected.
export default function TalentStartPage() {
  const { id, job } = route.useSearch();
  const navigate = useNavigate();
  const legacy = useSearch(id);

  useEffect(() => {
    if (!id || !legacy.data) return;
    const to = legacyTarget(legacy.data) === "candidates" ? "/talent-search/$id/candidates" : "/talent-search/$id";
    navigate({ to, params: { id }, search: job ? { job } : {}, replace: true });
  }, [id, job, legacy.data, navigate]);

  return <div />;
}
