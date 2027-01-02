<script setup lang="ts">
import { arrangeQuestionText, type QuestionTextKind } from "~/utils/question-structure";

// Question Markdown with its reading structure (utils/question-structure.ts) and the type size of
// its role: `stem` on the blackboard, `passage` on paper, `choice`, and `answer` for explanations.
// Styles are unscoped so they reach the rendered Markdown, and unlayered so they win over the
// typography plugin.
defineOptions({ inheritAttrs: false });
defineProps<{ value: string; kind: QuestionTextKind }>();
</script>

<template>
  <MDC v-slot="{ body }" :value="value">
    <MDCRenderer
      v-if="body"
      v-bind="$attrs"
      :body="arrangeQuestionText(body, kind)"
      :unwrap="kind === 'choice' ? 'p' : undefined"
      class="question-text prose max-w-none"
      :class="`question-text--${kind}`"
    />
  </MDC>
</template>

<style>
.question-text {
  text-autospace: normal;
  line-break: strict;
  text-wrap: pretty;
  overflow-wrap: break-word;
}
.question-text--stem {
  font-family: var(--font-serif);
  font-size: var(--text-board);
  line-height: var(--text-board--line-height);
}
.question-text--passage {
  max-width: 42rem;
  font-family: var(--font-serif);
  font-size: var(--text-reading);
  line-height: var(--text-reading--line-height);
}
.question-text--choice {
  font-size: var(--text-choice);
  line-height: var(--text-choice--line-height);
}
.question-text--answer {
  font-size: var(--text-answer);
  line-height: var(--text-answer--line-height);
}

/* The gap between paragraphs stays clearly larger than the gap between lines. */
.question-text :where(p, li) {
  margin-block: 0;
  font-size: inherit;
  line-height: inherit;
}
.question-text :where(* + p, * + ul, * + ol, * + details) {
  margin-top: 1rem;
}
.question-text--answer :where(* + p, * + ul, * + ol) {
  margin-top: 0.875rem;
}
.question-text :where(li + li, li > ul, li > ol, .enum + .enum) {
  margin-top: 0.5rem;
}
.question-text :where(ul, ol) {
  padding-left: 1.375rem;
}
.question-text :where(li) {
  padding-left: 0.125rem;
}
.question-text > :first-child {
  margin-top: 0;
}
.question-text > :last-child {
  margin-bottom: 0;
}

/* The serif has one weight, so emphasis inside it switches to the sans. Headings in a question are
   structure, not links. */
.question-text :where(strong, h2, h3, h4) {
  font-family: var(--font-sans);
  font-weight: 600;
}
.question-text :where(h2, h3, h4) {
  margin-block: 1.75rem 0.5rem;
  font-size: 1em;
  line-height: 1.5;
}
.question-text :where(h2, h3, h4) a {
  border: 0;
  color: inherit;
  text-decoration: none;
  pointer-events: none;
}

/* Quotes hold passages and translations; a page of quoted italics is hard to read. */
.question-text blockquote {
  margin: 0.75rem 0 0.875rem;
  padding: 0 0 0 1rem;
  border: 0;
  border-left: 1px solid var(--ui-border-accented);
  font-style: normal;
  font-weight: 400;
  quotes: none;
}
.question-text blockquote p::before,
.question-text blockquote p::after {
  content: none;
}

.question-text :where(table) {
  font-family: var(--font-sans);
  font-size: var(--text-small);
  line-height: 1.5;
}
.question-text--passage :where(th, td) {
  min-width: 9rem;
  padding: 0.5rem 0.75rem;
  vertical-align: top;
}

/* Code keeps its columns: wrapping breaks trees and pseudocode. Long lines scroll sideways. */
.question-text pre {
  /* MDC keeps Shiki's token colours; plain and highlighted blocks share the inset. */
  background-color: color-mix(in srgb, var(--board) 70%, #000);
  border-color: var(--board-line);
  color: var(--board-ink);
  font-size: var(--text-choice);
  line-height: 1.6;
  overflow-x: auto;
  scrollbar-width: thin;
  white-space: pre !important;
  overflow-wrap: normal;
  text-wrap: nowrap;
}
.question-text pre code {
  color: inherit;
  white-space: pre !important;
}
.question-text :where(code:not(pre code)) {
  font-size: 0.95em;
}
.question-text pre + button,
.question-text button:has(+ pre) {
  display: none;
}
.question-text .enum {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  column-gap: 0.5rem;
}

/* Paragraph numbers sit in the margin and are generated, so copied text stays clean. */
.question-text .numbered {
  position: relative;
  margin-top: 1.25rem;
}
.question-text > .numbered:first-child {
  margin-top: 0;
}
.question-text:has(.numbered) {
  padding-left: 1.5rem;
}
.question-text .numbered::before {
  content: attr(data-number);
  position: absolute;
  right: calc(100% + 0.5rem);
  color: var(--ui-text-dimmed);
  font-family: var(--font-sans);
  font-size: var(--text-caption);
  font-variant-numeric: tabular-nums;
}
.question-text :where(.instruction, .credit) {
  color: var(--ui-text-muted);
  font-family: var(--font-sans);
  font-size: var(--text-small);
  line-height: 1.5;
}
.question-text:has(.numbered) .instruction {
  margin-left: -1.5rem;
}

.question-text .fold {
  margin-bottom: 1.25rem;
  padding-block: 0.25rem;
  border-block: 1px solid var(--ui-border);
}
.question-text .fold summary {
  display: flex;
  min-height: var(--spacing-touch);
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}
.question-text .fold summary::before {
  content: "";
  flex: none;
  width: 0.4rem;
  height: 0.4rem;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(-45deg);
  transition: transform var(--duration-fast) var(--ease-standard);
}
.question-text .fold[open] summary::before {
  transform: rotate(45deg);
}
</style>
