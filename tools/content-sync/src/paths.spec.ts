import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseQuestionPath } from "./paths.js";

describe("parseQuestionPath order", () => {
  it("keeps every sub-question before the next question, past the tenth one", () => {
    const order = ["q01", "q01a", "q01j", "q01z", "q02", "q10"].map(
      (stem) => parseQuestionPath(`questions/ntu/2026/co-os/${stem}.md`).order,
    );
    assert.deepEqual(
      order,
      [...new Set(order)].sort((a, b) => a - b),
    );
  });
});
