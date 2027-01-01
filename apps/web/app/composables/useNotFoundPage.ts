import type { UseQueryReturnType } from "@tanstack/vue-query";
import { onServerPrefetch, watch } from "vue";
import { ApiError } from "~/utils/api-error";

// For a page about one resource: a missing one is a real 404 page (SEO/UX), not an inline retry
// banner. Other failures (network/5xx) keep the retryable <ErrorState>.
export function useNotFoundPage(
  { error, suspense }: Pick<UseQueryReturnType<unknown, Error>, "error" | "suspense">,
  statusText: string,
) {
  const isMissing = () => error.value instanceof ApiError && error.value.code === "NOT_FOUND";

  watch(error, () => {
    if (isMissing()) showError({ status: 404, statusText });
  });

  // SSR needs the same 404 to become a real HTTP 404 (not a 200 with an empty shell), so crawlers
  // don't index a dead id. useApiQuery's own onServerPrefetch already awaited the fetch; this
  // re-awaits the same settled query (no extra request) purely to read its outcome.
  onServerPrefetch(async () => {
    await suspense().catch(() => {});
    if (isMissing()) throw createError({ status: 404, statusText, fatal: true });
  });
}
