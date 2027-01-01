import { afterEach, expect, it, vi } from "vitest";
import { edgeCachedFetch } from "./edge-cached-fetch";

const url = "https://api.test/questions/1";

function setup(status = 200) {
  const store = new Map<string, Response>();
  const fetchMock = vi.fn(async () => Response.json({ data: 1 }, { status }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, response: Response) => void store.set(key, response),
    }),
  });
  return { fetchMock, store };
}

afterEach(() => vi.unstubAllGlobals());

it("serves repeat requests from the cache", async () => {
  const { fetchMock, store } = setup();
  for (let i = 0; i < 3; i++)
    expect(await (await edgeCachedFetch(url)).json()).toEqual({ data: 1 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(store.get(url)?.headers.get("cache-control")).toBe("public, max-age=3600");
});

it("does not cache errors or writes", async () => {
  const failing = setup(429);
  await edgeCachedFetch(url);
  expect(failing.store.size).toBe(0);

  const { store } = setup();
  await edgeCachedFetch(url, { method: "POST" });
  expect(store.size).toBe(0);
});

it("falls back to plain fetch without a cache, and survives a failed write", async () => {
  const { fetchMock } = setup();
  vi.stubGlobal("caches", undefined);
  expect((await edgeCachedFetch(url)).ok).toBe(true);
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async () => undefined,
      put: async () => {
        throw new Error("413");
      },
    }),
  });
  expect((await edgeCachedFetch(url)).ok).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
