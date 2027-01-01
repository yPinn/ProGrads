<script setup lang="ts">
import type { Choice } from "@prograds/shared";

// The choices as an answer sheet. A filled bubble is the reader's pick; once `revealed`, the red pen
// circles the right options and crosses a wrong pick. Disputed questions (`graded` false) get no
// marks. Native radios and checkboxes, so keyboard and screen readers work as they expect.
const props = defineProps<{
  choices: Choice[];
  name: string;
  multiple: boolean;
  revealed: boolean;
  graded: boolean;
}>();
const picks = defineModel<string[]>({ required: true });

function pick(label: string) {
  if (!props.multiple) picks.value = [label];
  else if (picks.value.includes(label)) picks.value = picks.value.filter((l) => l !== label);
  else picks.value = [...picks.value, label];
}
const marked = computed(() => props.revealed && props.graded);
const isWrongPick = (c: Choice) => marked.value && !c.isCorrect && picks.value.includes(c.label);

// Dragging across a choice selects its text to copy, and must not answer the question as well.
function ignoreTextSelection(event: MouseEvent) {
  if (event.detail && window.getSelection()?.toString()) event.preventDefault();
}
// A double click would otherwise select a word and block the second click.
function keepDoubleClick(event: MouseEvent) {
  if (event.detail > 1) event.preventDefault();
}
</script>

<template>
  <fieldset class="text-choice">
    <legend class="sr-only">{{ multiple ? "選項，可複選" : "選項，單選" }}</legend>
    <p v-if="multiple && !revealed" class="text-muted text-small mb-1 select-none">可複選</p>
    <label
      v-for="(c, i) in choices"
      :key="c.label"
      class="-mx-3 flex gap-4.5 rounded-card p-3 not-first-of-type:mt-1 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-primary touch-manipulation"
      :class="
        revealed
          ? marked && !c.isCorrect && !isWrongPick(c) && 'text-muted'
          : 'cursor-pointer transition-colors has-checked:bg-default hover:bg-elevated/50'
      "
      @click="ignoreTextSelection"
      @mousedown="keepDoubleClick"
    >
      <input
        :type="multiple ? 'checkbox' : 'radio'"
        :name="name"
        class="sr-only"
        :checked="picks.includes(c.label)"
        :disabled="revealed"
        @change="pick(c.label)"
      />
      <span class="relative shrink-0 self-start">
        <PenCircle :on="marked && c.isCorrect" :seed="i" class="text-error-ink">
          <span
            class="text-small grid size-6.5 place-items-center rounded-full border leading-none font-semibold transition-colors"
            :class="
              picks.includes(c.label)
                ? revealed
                  ? 'border-primary text-primary border-2'
                  : 'border-primary bg-primary text-inverted'
                : 'border-(--ui-text-dimmed) text-muted'
            "
            >{{ c.label }}</span
          >
        </PenCircle>
        <!-- Beside the letter, not over it: the letter must stay readable. -->
        <PenMark
          v-if="isWrongPick(c)"
          kind="cross"
          :seed="i"
          class="text-error-ink absolute -top-2 left-4.5 size-4.5"
        />
      </span>
      <span class="min-w-0 flex-1">
        <QuestionText
          :value="c.contentMd"
          kind="choice"
          :class="marked && !c.isCorrect && !isWrongPick(c) && 'text-muted'"
        />
        <span v-if="marked && c.isCorrect" class="sr-only select-none">正解</span>
        <span v-else-if="isWrongPick(c)" class="sr-only select-none">你選的，不正確</span>
      </span>
    </label>
  </fieldset>
</template>
