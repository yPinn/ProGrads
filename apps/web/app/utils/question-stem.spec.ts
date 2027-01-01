import { describe, expect, it } from "vitest";
import { estimateLines, fitsBoard, markBlank, splitPoints } from "./question-stem";

describe("question stem", () => {
  it("lifts the marks out of the opening", () => {
    expect(splitPoints("(4 points) Which is true?")).toEqual({
      points: "4 分",
      body: "Which is true?",
    });
    expect(splitPoints("（5%）何者正確？")).toEqual({ points: "5%", body: "何者正確？" });
    expect(splitPoints("Given 4 points in a plane")).toEqual({
      points: "",
      body: "Given 4 points in a plane",
    });
  });

  it("sends long stems to paper", () => {
    expect(estimateLines("中".repeat(30))).toBe(2);
    expect(fitsBoard("A short question?")).toBe(true);
    expect(fitsBoard("A line.\n".repeat(20))).toBe(false);
  });

  it("highlights only the blank being answered", () => {
    const md = "make **(22)\\_\\_\\_** and **(23)\\_\\_\\_** choices";
    expect(markBlank(md, "23")).toBe(
      "make **(22)\\_\\_\\_** and **(23)\\_\\_\\_**{.marker .blank} choices",
    );
    expect(markBlank(md, "3-(1)")).toBe(md);
  });
});
