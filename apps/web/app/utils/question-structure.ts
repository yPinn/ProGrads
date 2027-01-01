import type { MDCElement, MDCNode, MDCRoot } from "@nuxtjs/mdc";

// Reading structure for parsed question Markdown: paragraph numbers, hanging indents, one line per
// choice. It only regroups nodes for display; the exam text itself must never change.
export type QuestionTextKind = "stem" | "passage" | "answer" | "choice";

const element = (tag: string, className: string, children: MDCNode[]): MDCElement => ({
  type: "element",
  tag,
  props: className ? { className: [className] } : {},
  children,
});
const text = (value: string): MDCNode => ({ type: "text", value });
const isBlank = (n: MDCNode) => n.type === "text" && !n.value.trim();
const isParagraph = (n: MDCNode): n is MDCElement => n.type === "element" && n.tag === "p";
const isPlainParagraph = (n: MDCNode): n is MDCElement => isParagraph(n) && !n.props?.className;
const withClass = (n: MDCElement, className: string, children = n.children): MDCElement => ({
  ...n,
  props: { className: [className] },
  children,
});

export function nodeText(n: MDCNode | MDCRoot): string {
  if (n.type === "text") return n.value;
  return "children" in n ? n.children.map(nodeText).join("") : "";
}

// MDC reads plain [text] as an inline span and drops the brackets, turning B[i] into Bi. Formulas are
// left alone: KaTeX lays out subscripts and fractions with bare spans of its own.
function restoreBrackets(nodes: MDCNode[]): MDCNode[] {
  return nodes.flatMap((n) => {
    if (n.type !== "element" || String(n.props?.className).includes("katex")) return [n];
    const children = restoreBrackets(n.children);
    return n.tag === "span" && !Object.keys(n.props ?? {}).length
      ? [text("["), ...children, text("]")]
      : [{ ...n, children }];
  });
}

const MARKER =
  /^\s*([(（](?:[一二三四五六七八九十]+|\d{1,2}|[a-zA-Z]|[ivx]+)[)）]|(?:[a-z]|\d{1,2})\.(?=\s)|[一二三四五六七八九十]、)\s*/;
const CHOICE_MENTION = /[(（][A-H][)）]/;

const hanging = (marker: string, body: MDCNode[]) =>
  element("p", "enum", [element("span", "enum-mark", [text(marker)]), element("span", "", body)]);

// "(1) …" or "a. …" as its own paragraph: the marker in a column, the text beside it.
function hangMarker(p: MDCElement): MDCElement {
  const [first, ...rest] = p.children;
  const match = first?.type === "text" ? MARKER.exec(first.value) : null;
  if (first?.type !== "text" || !match) return p;
  // "(A) … 與 (B) …" discusses several choices at once, so (A) does not label the paragraph.
  if (CHOICE_MENTION.test(match[0]) && CHOICE_MENTION.test(nodeText(p).slice(match[0].length))) {
    return p;
  }
  return hanging(match[0], [text(first.value.slice(match[0].length)), ...rest]);
}

// "(A)、(B) …" and "(C)(D) …" speak of several choices at once and stay together.
const JOINS_NEXT = /^\s*($|[、，,及與和或])|[、及與和或]\s*$/;
const leadingChoice = (s: string) => /^\([A-H]\)/.exec(s)?.[0];
const SENTENCE_START = /(^|[。；：;:.!?？])\s*$/;

// One paragraph that walks through the choices, "(A) … 。(B) … 。": a line for each. A marker counts
// only at the start of a sentence and the first time its letter appears, so "故選 (A)" stays put.
function splitByChoice(p: MDCElement): MDCElement[] {
  const intro: MDCNode[] = [];
  const items: { marker: string; body: MDCNode[] }[] = [];
  const used = new Set<string>();
  let before = "";
  const current = () => items.at(-1)?.body ?? intro;
  for (const child of p.children) {
    if (child.type !== "text") {
      current().push(child);
      before = nodeText(child);
      continue;
    }
    const parts = child.value.split(/(?=\([A-H]\))/);
    for (const [i, part] of parts.entries()) {
      const marker = leadingChoice(part);
      const next = leadingChoice(parts[i + 1] ?? "");
      if (
        marker &&
        !used.has(marker) &&
        SENTENCE_START.test(before) &&
        !(next && !used.has(next) && JOINS_NEXT.test(part.slice(marker.length)))
      ) {
        used.add(marker);
        items.push({ marker, body: [text(part.slice(marker.length).trimStart())] });
      } else {
        current().push(text(part));
      }
      before = part;
    }
  }
  if (items.length < 2) return [p];
  return [
    ...(intro.some((n) => !isBlank(n)) ? [{ ...p, children: intro }] : []),
    ...items.map(({ marker, body }) => hanging(marker, body)),
  ];
}

const INSTRUCTION =
  /^(第[一二三四五六七八九十\d]+大?題|\(?[IVX]+\.|For (problems|questions)|Questions?\s|請根據|以下為|Choose|Read )/i;
const CREDIT = /^\s*\[?\s*(excerpt|adapted|source|來源|節錄|摘自)/i;

function arrangePassage(nodes: MDCNode[]): MDCNode[] {
  const out: MDCNode[] = [];
  let started = false;
  for (const n of nodes) {
    if (!isParagraph(n)) {
      out.push(n);
      if (!isBlank(n)) started = true;
      continue;
    }
    const value = nodeText(n).trim();
    if (!started && value.length < 200 && INSTRUCTION.test(value)) {
      out.push(withClass(n, "instruction"));
      continue;
    }
    started = true;
    // A trailing "[excerpt from …]" credit gets its own small line.
    const at = n.children.findIndex(
      (c, i) =>
        c.type === "text" &&
        c.value === "[" &&
        CREDIT.test(nodeText(n.children[i + 1] ?? text(""))),
    );
    if (at > 0) {
      out.push(hangMarker({ ...n, children: n.children.slice(0, at) }));
      out.push(withClass(n, "credit", n.children.slice(at)));
    } else {
      out.push(CREDIT.test(value) ? withClass(n, "credit") : hangMarker(n));
    }
  }
  // Explanations cite "第 3 段", so longer passages carry paragraph numbers.
  if (out.filter(isPlainParagraph).length < 3) return out;
  let number = 0;
  return out.map((n) =>
    isPlainParagraph(n)
      ? { ...n, props: { className: ["numbered"], "data-number": String(++number) } }
      : n,
  );
}

function arrangeAnswer(nodes: MDCNode[]): MDCNode[] {
  const out: MDCNode[] = [];
  for (const n of nodes) {
    const last = out.findLastIndex((x) => !isBlank(x));
    const title = out[last];
    // A full translation of the passage precedes the reasoning; fold it so the answer leads.
    if (
      n.type === "element" &&
      n.tag === "blockquote" &&
      title?.type === "element" &&
      /中譯|翻譯|譯文/.test(nodeText(title))
    ) {
      out.splice(last);
      const summary = element("summary", "", [element("span", "", title.children)]);
      out.push(element("details", "fold", [summary, n]));
    } else if (isParagraph(n)) {
      out.push(...splitByChoice(n).map((p) => (p.props?.className ? p : hangMarker(p))));
    } else {
      out.push(n);
    }
  }
  return out;
}

export function arrangeQuestionText(body: MDCRoot, kind: QuestionTextKind): MDCRoot {
  const nodes = restoreBrackets(body.children);
  if (kind === "choice") return { ...body, children: nodes };
  if (kind === "answer") return { ...body, children: arrangeAnswer(nodes) };
  if (kind === "stem") {
    return { ...body, children: nodes.map((n) => (isParagraph(n) ? hangMarker(n) : n)) };
  }
  // Passages are stored as one quote; arrange what is inside it.
  const quotes = nodes.filter((n) => !isBlank(n));
  const isQuote = (n: MDCNode) => n.type === "element" && n.tag === "blockquote";
  const inner =
    quotes.length && quotes.every(isQuote)
      ? quotes.flatMap((n) => (n as MDCElement).children)
      : nodes;
  return { ...body, children: arrangePassage(inner) };
}
