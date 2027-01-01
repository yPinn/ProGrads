// Headers for API calls made by the web server. They let the API rate limit each visitor instead
// of Cloudflare's shared Worker address (apps/api/src/common/visitor-ip.ts). Server only: the key
// must never reach the browser. Without a key, or outside Cloudflare, nothing is sent.
export function visitorHeaders(key: string, ip?: string | null): Record<string, string> {
  return key && ip ? { "x-web-server-key": key, "x-visitor-ip": ip } : {};
}
