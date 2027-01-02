import { describe, expect, it, vi, afterEach } from "vitest";
import { paperRecords, writtenTotal } from "./written-total";

const rule = {
  admissionCode: "905",
  dept: "csie",
  name: "資訊工程學系碩士班 一般生",
  regular: 228.1,
  sourceUrl: "https://example.edu/r",
  prospectusUrl: "https://example.edu/p",
  papers: ["dsa", "co-os-b", "math-a", "english-a"].map((slug, i) => ({
    id: "id-" + slug,
    slug,
    name: slug,
    factor: i === 3 ? 0.1 : 1,
    total: 100,
  })),
};
function score(slug: string, min: number, max = min) {
  return { slug, min, max, total: 100, date: "2026-01-01T00:00:00.000Z" };
}
describe("written total", () => {
  const dsa = score("dsa", 60, 80);
  const english = score("english-a", 71);
  it("subtracts both ends from the cutoff without guessing missing scores", () => {
    expect(writtenTotal(rule, [dsa])).toMatchObject({
      min: 60,
      max: 80,
      remaining: 210,
      total: 310,
      need: { min: 148.1, max: 168.1 },
    });
    expect(writtenTotal(rule, [dsa, english])).toMatchObject({
      min: 67.1,
      max: 87.1,
      remaining: 200,
      need: { min: 141, max: 161 },
    });
    const low = writtenTotal(rule, [score("dsa", 10, 15)]);
    expect(low.need.min).toBeGreaterThan(low.remaining);
  });
  it("classifies the entire interval including exact equality", () => {
    const finish = (min: number, max = min) =>
      writtenTotal(rule, [
        score("dsa", min, max),
        score("co-os-b", 70),
        score("math-a", 80),
        english,
      ]);
    expect(finish(71)).toMatchObject({
      min: 228.1,
      max: 228.1,
      remaining: 0,
      status: "達到",
      need: { min: 0, max: 0 },
    });
    expect(finish(70, 71).status).toBe("可能達到");
    expect(finish(69, 70)).toMatchObject({ status: "未達到", need: { min: 1, max: 2 } });
    expect(finish(72, 80).status).toBe("達到");
  });
});

describe("browser records", () => {
  const store = paperRecords(rule, "ntu", 2023);
  const key = "prograds:written:ntu:2023:905:dsa";
  const own = score("dsa", 64, 88);
  afterEach(() => vi.unstubAllGlobals());
  it("cleans fractional self-grades before displaying, saving and checking the maximum", () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => memory.get(k),
      setItem: (k: string, v: string) => memory.set(k, v),
    });
    const saved = store.save("dsa", score("dsa", 10 + 0.1 + 0.2, 100 + Number.EPSILON * 100));
    expect(saved.records[0]).toMatchObject({ min: 10.3, max: 100 });
    expect(JSON.parse(memory.get(key)!)).toEqual(saved.records[0]);
    expect(store.load()?.records).toEqual(saved.records);
  });
  it("keeps only the latest score per paper and clears only this group", () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => memory.get(k),
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
    });
    store.save("dsa", own);
    store.save("dsa", score("dsa", 70));
    const next = store.save("english-a", score("english-a", 70));
    expect(next.records).toHaveLength(2);
    expect(next.records[0]).toMatchObject({ slug: "dsa", min: 70, max: 70 });
    expect(Object.keys(JSON.parse(memory.get(key)!)).sort()).toEqual([
      "date",
      "max",
      "min",
      "slug",
      "total",
    ]);
    memory.set("other", "keep");
    expect(store.clear()).toEqual({ records: [], failed: false });
    expect([...memory.keys()]).toEqual(["other"]);
  });
  it("ignores corrupt JSON, other papers, wrong maxima, invalid ranges and dates", () => {
    const values = [
      "{",
      "null",
      ...[
        { slug: "math-a" },
        { min: "64" },
        { min: -1 },
        { max: 101 },
        { min: 89 },
        { total: 99 },
        { date: "bad" },
        { date: "2026-01-01T00:00:00Z" },
      ].map((fields) => JSON.stringify({ ...own, ...fields })),
    ];
    for (const raw of values) {
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => (k === key ? raw : null),
        setItem: vi.fn(),
      });
      expect(store.save("math-a", score("math-a", 70)).records.map((s) => s.slug)).toEqual([
        "math-a",
      ]);
    }
  });
  it("keeps the current score available when access is blocked or quota runs out", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, removeItem: blocked });
    expect(store.load()).toBeUndefined();
    expect(store.save("dsa", own)).toMatchObject({ records: [{ min: 64, max: 88 }], failed: true });
    expect(store.clear()).toEqual({ records: [], failed: true });
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => (k === key ? JSON.stringify(own) : null),
      setItem: blocked,
    });
    expect(store.save("math-a", score("math-a", 70))).toMatchObject({
      records: [own, { slug: "math-a" }],
      failed: true,
    });
  });
});
