import { useQuery } from "@tanstack/react-query";
import { useUserKey } from "@/lib/userKey";
import { listOAuthConnections } from "@/modules/oauth/api";

export const OAUTH_CONNECTIONS_QUERY_KEY = "oauth-connections";

export function useOAuthConnections(enabled = true) {
  return useQuery({
    queryKey: useUserKey(OAUTH_CONNECTIONS_QUERY_KEY),
    queryFn: listOAuthConnections,
    enabled,
    staleTime: 30_000,
  });
}

