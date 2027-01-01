import { describe, expect, it } from "vitest";
import type { MDCElement, MDCNode, MDCRoot } from "@nuxtjs/mdc";
import { parseMarkdown } from "@nuxtjs/mdc/runtime";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import { arrangeQuestionText, nodeText, type QuestionTextKind } from "./question-structure";

// The same plugins as nuxt.config.ts: formulas bring spans of their own.
const parse = (md: string) =>
  parseMarkdown(md, {
    remark: { plugins: { "remark-math": { instance: remarkMath } } },
    rehype: { plugins: { "rehype-katex": { instance: rehypeKatex } } },
  });
async function arrange(md: string, kind: QuestionTextKind): Promise<MDCRoot> {
  return arrangeQuestionText((await parse(md)).body, kind);
}
const elements = (root: MDCRoot) =>
  root.children.filter((n: MDCNode): n is MDCElement => n.type === "element");
const classes = (root: MDCRoot) => elements(root).map((n) => n.props?.className?.[0] ?? n.tag);

describe("arrangeQuestionText", () => {
  it("keeps the brackets MDC drops from array indexes", async () => {
    expect(nodeText(await arrange("Every access to B[i] misses.", "choice"))).toBe(
      "Every access to B[i] misses.",
    );
  });

  it("adds no brackets to formulas or code", async () => {
    const md =
      "Let $a_n$ be $\\frac{a}{b}$ and `c[j]`, as in B[i].\n\n$$x_1$$\n\n```c\nd[k] = 1;\n```";
    const plain = nodeText((await parse(md)).body);
    expect(nodeText(await arrange(md, "stem"))).toBe(plain.replace("Bi.", "B[i]."));
  });

  it("hangs enumerated paragraphs in a stem", async () => {
    const root = await arrange("Consider the list.\n\n(1) First.\n\n(a) Second.", "stem");
    expect(classes(root)).toEqual(["p", "enum", "enum"]);
  });

  it("gives each choice a line, in any order, and leaves mentions alone", async () => {
    const split = await arrange("(B) 錯在定義。(A) 也錯，與 (B) 同理。故選 (C)。", "answer");
    expect(classes(split)).toEqual(["enum", "enum"]);
    expect(nodeText(split)).toContain("故選 (C)");
    expect(classes(await arrange("故選 (A)。", "answer"))).toEqual(["p"]);
  });

  it("does not label a joint statement with one letter", async () => {
    expect(classes(await arrange("(A)、(B) 的憑證由委任人提供。(C) 正確。", "answer"))).toEqual([
      "p",
    ]);
    expect(classes(await arrange("(C)(D) 都屬於工具的使用。", "answer"))).toEqual(["p"]);
  });

  it("numbers the paragraphs of a passage and sets instructions and credits apart", async () => {
    const md = [
      "請根據下列文章回答第 1 題。",
      "First.",
      "Second.",
      "Third. [excerpt from Some Book]",
    ];
    const root = await arrange(md.map((p) => `> ${p}`).join("\n>\n"), "passage");
    expect(classes(root)).toEqual(["instruction", "numbered", "numbered", "numbered", "credit"]);
    expect(elements(root).map((n) => n.props?.["data-number"])).toEqual([
      undefined,
      "1",
      "2",
      "3",
      undefined,
    ]);
  });

  it("leaves a short passage without numbers", async () => {
    expect(classes(await arrange("> First.\n>\n> Second.", "passage"))).toEqual(["p", "p"]);
  });

  it("folds a passage translation", async () => {
    const root = await arrange("**Passage D 中譯**：\n\n> 譯文。\n\n本題問主旨。", "answer");
    expect(classes(root)).toEqual(["fold", "p"]);
    expect(nodeText(root)).toContain("譯文。");
  });
});
