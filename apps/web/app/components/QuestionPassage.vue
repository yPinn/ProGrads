<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";

// Long reading matter as a printed sheet: dark text on paper, with the board colour kept as the
// header strip. Used for a passage shared by several questions and for stems too long for the board.
// `scroll` gives it its own scroll area on wide screens, so the question stays beside it.
// `clamp` shows the opening on small screens, so the question below stays within reach.
const props = defineProps<{
  value: string;
  label: string;
  scroll?: boolean;
  clamp?: boolean;
}>();

const expanded = ref(false);
const host = useTemplateRef<HTMLElement>("host");
watch(
  () => props.value,
  () => {
    expanded.value = false;
    host.value?.scrollTo(0, 0);
  },
);

// Bring the blank being answered into view, inside this box only, never the page. The Markdown
// renders asynchronously, hence the observer.
let observer: MutationObserver | undefined;
onMounted(() => {
  const box = host.value;
  if (!box) return;
  const seek = () => {
    const blank = box.querySelector<HTMLElement>(".blank");
    if (!blank) return;
    box.scrollTop +=
      blank.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientHeight / 3;
  };
  seek();
  observer = new MutationObserver(seek);
  observer.observe(box, { childList: true, subtree: true });
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <section :aria-label="label">
    <div
      class="text-small flex justify-between gap-4 rounded-t-card bg-(--board) px-5 py-2.5 text-(--board-ink) select-none lg:px-8"
    >
      <slot name="header"
        ><p>{{ label }}</p></slot
      >
    </div>
    <div
      class="border-default rounded-b-card border border-t-0 bg-(--surface-card) px-5 py-6 sm:px-8 sm:py-8 lg:py-6"
    >
      <div
        ref="host"
        class="focus-ring"
        :class="[
          scroll &&
            'lg:[scrollbar-width:thin] lg:-mr-5 lg:max-h-[calc(100dvh-var(--spacing-nav)-12.5rem)] lg:overflow-y-auto lg:pr-5',
          clamp &&
            !expanded &&
            'max-lg:max-h-50 max-lg:overflow-hidden max-lg:mask-b-from-70% sm:max-lg:max-h-72',
        ]"
        :tabindex="scroll ? 0 : undefined"
      >
        <RenderBoundary :label="label">
          <QuestionText :value="value" kind="passage" />
        </RenderBoundary>
      </div>
      <AppButton
        v-if="clamp"
        intent="ghost"
        class="mt-1 -ml-3 lg:hidden"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? "收合篇章" : "展開全文" }}
      </AppButton>
    </div>
  </section>
</template>
