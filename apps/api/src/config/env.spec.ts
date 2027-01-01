import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { envSchema, validateEnv } from "./env.js";

describe("validateEnv", () => {
  it("applies defaults when required env is provided", () => {
    const env = validateEnv({
      DATABASE_URL: "postgres://localhost:5432/app",
      WEB_BASE_URL: "http://localhost:3000",
    });
    expect(env).toEqual({
      NODE_ENV: "development",
      PORT: 8088,
      HOST: "0.0.0.0",
      DATABASE_URL: "postgres://localhost:5432/app",
      WEB_BASE_URL: "http://localhost:3000",
      THROTTLE_TTL: 60_000,
      THROTTLE_LIMIT: 100,
    });
  });

  // `pnpm env:check` compares local files with the example, so the example must be complete.
  it("has every variable in .env.example", () => {
    const example = readFileSync(new URL("../../.env.example", import.meta.url), "utf8");
    const listed = [...example.matchAll(/^(?:# )?([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]);
    const { NODE_ENV: _setByTooling, ...variables } = envSchema.shape;
    expect(listed.sort()).toEqual(Object.keys(variables).sort());
  });

  it("coerces PORT from a string", () => {
    const env = validateEnv({
      DATABASE_URL: "postgres://x",
      WEB_BASE_URL: "https://app.example.com",
      PORT: "3000",
    });
    expect(env.PORT).toBe(3000);
  });

  it("accepts an additional web origin for a parallel deployment", () => {
    const config = {
      DATABASE_URL: "postgres://x",
      WEB_BASE_URL: "https://prograds.llazypilot.com",
      WEB_ADDITIONAL_ORIGIN: "https://prograds-git.pages.dev",
    };
    expect(validateEnv(config).WEB_ADDITIONAL_ORIGIN).toBe(config.WEB_ADDITIONAL_ORIGIN);
    expect(() => validateEnv({ ...config, WEB_ADDITIONAL_ORIGIN: "*" })).toThrow();
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() => validateEnv({})).toThrow();
  });

  it("rejects an invalid NODE_ENV", () => {
    expect(() =>
      validateEnv({
        DATABASE_URL: "postgres://x",
        WEB_BASE_URL: "https://app.example.com",
        NODE_ENV: "staging",
      }),
    ).toThrow();
  });

  it("throws when WEB_BASE_URL is missing", () => {
    expect(() => validateEnv({ DATABASE_URL: "postgres://x" })).toThrow();
  });
});
