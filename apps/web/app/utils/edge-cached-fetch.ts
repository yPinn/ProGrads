// fetch for server rendering that keeps successful API responses in Cloudflare's cache for an hour.
// Cloudflare does not cache the HTML a Pages worker renders, so without this every page view hits
// the API and uses up its rate limit. The `cf` fetch options had no effect here.
// Outside Cloudflare (dev server) there is no cache and this is a plain fetch.
export async function edgeCachedFetch(input: RequestInfo | URL, init?: RequestInit) {
  const isGet = (init?.method ?? "GET").toUpperCase() === "GET";
  if (!isGet || typeof caches === "undefined") return fetch(input, init);

  const cache = await caches.open("api");
  const cached = await cache.match(input);
  if (cached) return cached;

  const response = await fetch(input, init);
  if (response.ok) {
    // Only the body and its type: headers such as Vary or the rate limit belong to one request.
    const copy = new Response(response.clone().body, {
      headers: {
        "content-type": response.headers.get("content-type") ?? "application/json",
        "cache-control": "public, max-age=3600",
      },
    });
    // A failed write only costs the next request a cache miss.
    await cache.put(input, copy).catch(() => {});
  }
  return response;
}
