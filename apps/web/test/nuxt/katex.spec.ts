import { createRequire } from "node:module";
import { expect, it } from "vitest";

// rehype-katex renders the HTML and our own katex supplies the CSS. Class names change between
// versions, so a mismatch silently breaks formula layout.
it("uses the same KaTeX version for formula HTML and CSS", () => {
  const app = createRequire(import.meta.url);
  const renderer = createRequire(app.resolve("rehype-katex"));
  expect(app("katex/package.json").version).toBe(renderer("katex/package.json").version);
});
