import {
  useQuery,
  type DefaultError,
  type QueryKey,
  type UseQueryOptions,
  type UseQueryReturnType,
} from "@tanstack/vue-query";
import { onServerPrefetch, toValue, type MaybeRefOrGetter } from "vue";
import { isTemporary } from "~/utils/api-error";

// Drop-in useQuery wrapper that also runs during SSR, so content pages render with real data
// instead of an empty shell (see docs/06-decisions.md D4 — SEO needs SSR, not a CSR waterfall).
// A failed prefetch is swallowed: the query hydrates in its error state (plugins/vue-query.ts), and
// <QueryState>/<ErrorState> already handle that inline — SSR shouldn't 500 on a flaky API call.
// The page still answers 503 when the failure is temporary, so crawlers come back instead of
// indexing it. Not while prerendering, where any error status would fail the whole build.
export function useApiQuery<
  TQueryFnData = unknown,
  TError = DefaultError,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>(
  options: MaybeRefOrGetter<UseQueryOptions<TQueryFnData, TError, TData, TQueryFnData, TQueryKey>>,
): UseQueryReturnType<TData, TError> {
  const query = useQuery(options);

  // A disabled query (enabled:false — e.g. /admissions or /faculty before the user picks a
  // school+dept) never fetches, so suspense() would await a status change that never arrives
  // and hang the SSR render forever. Skip prefetch for it; it renders in its initial pending/
  // disabled state and fetches client-side once enabled, same as before this wrapper existed.
  // (Cast is a narrow escape from UseQueryOptions' deep MaybeRefDeep typing, which toValue
  // can't unwrap generically — we only need the one field.)
  const enabledOption = (toValue(options) as { enabled?: MaybeRefOrGetter<boolean> }).enabled;
  if (toValue(enabledOption) !== false) {
    const event = import.meta.server ? useRequestEvent() : undefined;
    const cacheControl = useResponseHeader("cache-control");
    // Registered in the browser too, where it never runs: Vue numbers useId() by which components
    // prefetch, so a server-only hook gave every menu a different id after hydration.
    onServerPrefetch(async () => {
      await query.suspense().catch(() => {});
      if (event && !import.meta.prerender && query.error.value && isTemporary(query.error.value)) {
        setResponseStatus(event, 503);
        cacheControl.value = "no-store";
      }
    });
  }

  return query;
}
