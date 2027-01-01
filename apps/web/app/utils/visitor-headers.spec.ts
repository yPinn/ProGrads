// @vitest-environment node
import { expect, it } from "vitest";
import { visitorHeaders } from "./visitor-headers";

it("sends the key only together with a visitor IP", () => {
  expect(visitorHeaders("secret", "203.0.113.7")).toEqual({
    "x-web-server-key": "secret",
    "x-visitor-ip": "203.0.113.7",
  });
  expect(visitorHeaders("secret", undefined)).toEqual({});
  expect(visitorHeaders("", "203.0.113.7")).toEqual({});
});
