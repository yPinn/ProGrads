import { expect, it } from "vitest";
import { visitorIp } from "./visitor-ip.js";

const key = "k".repeat(32);
const request = (headers: Record<string, string>) => ({ ip: "10.0.0.1", headers });

it("uses the visitor IP sent with the right key", () => {
  const ip = (value: string) =>
    visitorIp(request({ "x-web-server-key": key, "x-visitor-ip": value }), key);
  expect(ip("203.0.113.7")).toBe("203.0.113.7");
  expect(ip("2001:db8::1")).toBe("2001:db8::1");
  expect(ip("not-an-ip")).toBe("10.0.0.1");
});

it("ignores the header without the right key", () => {
  const spoofed = { "x-visitor-ip": "203.0.113.7" };
  expect(visitorIp(request(spoofed), key)).toBe("10.0.0.1");
  expect(visitorIp(request({ ...spoofed, "x-web-server-key": "wrong" }), key)).toBe("10.0.0.1");
  // No key configured: an empty one must not match.
  expect(visitorIp(request({ ...spoofed, "x-web-server-key": "" }), "")).toBe("10.0.0.1");
  expect(visitorIp(request({ ...spoofed, "x-web-server-key": "" }), undefined)).toBe("10.0.0.1");
});
