// @vitest-environment node
import { describe, it, expect } from "vitest";
import { selectAriaLabel, selectFilterFields, toSchoolItems, toSelectItems } from "./select";

describe("toSchoolItems", () => {
  const school = { slug: "ntu", name: "國立臺灣大學" };

  it("falls back to the full name for older responses and null short names", () => {
    const expected = [{ label: school.name, value: school.slug }];
    expect(toSchoolItems([school], "short")).toEqual(expected);
    expect(toSchoolItems([{ ...school, shortName: null }], "short")).toEqual(expected);
    expect(toSchoolItems(undefined, "short")).toEqual([]);
  });

  it.each(["short", "full"] as const)("matches both names and the slug in %s mode", (mode) => {
    const items = toSchoolItems(
      [
        { ...school, shortName: "臺大" },
        { slug: "nthu", name: "國立清華大學", shortName: "清大" },
      ],
      mode,
    );
    expect(items[0]?.label).toBe(mode === "short" ? "臺大" : school.name);
    for (const query of ["臺大", school.name, "臺灣", "ntu"]) {
      const matches = items.filter((item) =>
        selectFilterFields.some((key) => item[key]?.includes(query)),
      );
      expect(matches.map((item) => item.value)).toEqual(["ntu"]);
    }
  });
});

describe("selectAriaLabel", () => {
  const items = toSchoolItems(
    [
      { slug: "ntu", name: "國立臺灣大學", shortName: "臺大" },
      { slug: "nthu", name: "國立清華大學", shortName: "清大" },
      { slug: "ncu", name: "國立中央大學", shortName: null },
    ],
    "short",
  );

  it("names the selected school and falls back to the field label when cleared", () => {
    expect(selectAriaLabel("學校", items, "ntu")).toBe("學校，臺大（國立臺灣大學）");
    expect(selectAriaLabel("學校", items, undefined)).toBe("學校");
    expect(selectAriaLabel("學校", items, [])).toBe("學校");
  });

  it("includes every full name in selection order, even without a short name", () => {
    expect(selectAriaLabel("學校", items, ["nthu", "ncu", "ntu"])).toBe(
      "學校，清大（國立清華大學），國立中央大學，臺大（國立臺灣大學）",
    );
  });
});

describe("toSelectItems", () => {
  it("maps slug+name rows to label/value items", () => {
    expect(toSelectItems([{ slug: "ntu", name: "臺灣大學" }])).toEqual([
      { label: "臺灣大學", value: "ntu" },
    ]);
  });

  it("preserves row order", () => {
    expect(
      toSelectItems([
        { slug: "ntu", name: "臺灣大學" },
        { slug: "nthu", name: "清華大學" },
      ]),
    ).toEqual([
      { label: "臺灣大學", value: "ntu" },
      { label: "清華大學", value: "nthu" },
    ]);
  });

  it("returns an empty array for undefined input", () => {
    expect(toSelectItems(undefined)).toEqual([]);
  });

  it("returns an empty array for an empty list", () => {
    expect(toSelectItems([])).toEqual([]);
  });
});
