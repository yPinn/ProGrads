<script setup lang="ts">
import type { Explanation } from "@prograds/shared";
import { REVIEW_STATUS_LABELS } from "~/utils/question-labels";

// The standard explanation, on paper like a class handout. Always says who wrote it.
withDefaults(defineProps<{ explanation: Explanation; as?: "h2" | "h3" }>(), { as: "h2" });
</script>

<template>
  <section aria-label="解析">
    <div class="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 select-none">
      <SectionHeading :as="as">解析</SectionHeading>
      <AppBadge v-if="explanation.reviewStatus !== 'ai_generated'" intent="meta" size="sm">{{
        REVIEW_STATUS_LABELS[explanation.reviewStatus]
      }}</AppBadge>
      <p v-if="explanation.reviewStatus !== 'human_verified'" class="text-muted text-small ml-auto">
        AI 生成，僅供參考
      </p>
    </div>
    <RenderBoundary label="解析">
      <QuestionText :value="explanation.standardAnswer" kind="answer" />
    </RenderBoundary>
  </section>
</template>
