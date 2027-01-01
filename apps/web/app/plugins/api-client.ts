import { edgeCachedFetch } from "~/utils/edge-cached-fetch";
import { envelopeToApiError, networkToApiError } from "~/utils/api-error";
import { visitorHeaders } from "~/utils/visitor-headers";

// $fetch instance bound to the API base URL. Normalizes both failure modes into a typed
// ApiError: backend error envelopes ({ error: { code, message } }) keep their stable code;
// transport failures (no response) surface as "NETWORK". See docs/05-api-conventions.md.
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig();

  const api = $fetch.create(
    {
      baseURL: config.public.apiBaseUrl,
      headers: import.meta.server
        ? visitorHeaders(config.webServerKey, useRequestHeader("cf-connecting-ip"))
        : undefined,
      onResponseError({ response }) {
        throw envelopeToApiError(response._data, response.statusText, response.status);
      },
      onRequestError({ error }) {
        throw networkToApiError(error);
      },
    },
    // @ts-expect-error Nitro types $fetch.create without ofetch's second argument.
    import.meta.server ? { fetch: edgeCachedFetch } : {},
  );

  return { provide: { api } };
});
