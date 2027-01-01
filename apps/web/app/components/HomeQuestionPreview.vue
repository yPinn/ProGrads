<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useQuestion } from "~/composables/useQuestion";
import { useQuestionFacets } from "~/composables/useQuestionFacets";
import { useQuestions } from "~/composables/useQuestions";
import { icons } from "~/utils/icons";
import { estimateLines, splitPoints } from "~/utils/question-stem";

// One real question on the board, from the subject with the most papers. Loaded in the browser
// only: the home page is built ahead of time, and a question baked in would never change.
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
  // Loaded late, so math styles never delay the first paint of the home page.
  void import("katex/dist/katex.min.css");
});

const { data: facets, isPending: facetsPending } = useQuestionFacets();
const topSubject = computed(
  () => [...(facets.value?.subjects ?? [])].sort((a, b) => b.paperCount - a.paperCount)[0]?.slug,
);
const {
  data: list,
  isPending: listPending,
  isError,
  isFetching,
  refetch,
} = useQuestions(() => ({ subject: topSubject.value, page: 1, pageSize: 12 }), {
  enabled: computed(() => mounted.value && !facetsPending.value),
});

// Skip what the small board cannot show whole: long stems, and questions that need a passage.
const PREVIEW_LINES = 7;
const skipped = ref(new Set<string>());
const pool = computed(() =>
  (list.value?.items ?? []).map((q) => q.externalId).filter((id) => !skipped.value.has(id)),
);
const at = ref(0);
const currentId = computed(() => pool.value[at.value % pool.value.length] ?? "");
const { data: question, isError: questionFailed } = useQuestion(currentId);
watch(
  [question, questionFailed],
  ([q, failed]) => {
    const unfit = q && (q.groupPassageMd || estimateLines(q.contentMd) > PREVIEW_LINES);
    if (currentId.value && (failed || unfit)) {
      skipped.value = new Set([...skipped.value, currentId.value]);
    }
  },
  { immediate: true },
);

const shown = computed(() =>
  question.value && question.value.externalId === currentId.value ? question.value : null,
);
const loading = computed(() => (currentId.value ? !shown.value : listPending.value));
const DEMO = "二分搜尋為什麼需要排序？";
</script>

<template>
  <section aria-label="練習黑板" class="@container flex">
    <AppBoard class="flex min-h-[62cqi] w-full flex-col sm:p-8 lg:min-h-[75cqi]">
      <p class="text-small mb-5 font-sans opacity-85 select-none">
        <template v-if="shown">
          {{ shown.exam.school.name }} {{ shown.exam.year }}，{{ shown.examSubject.name }}，第
          {{ shown.number }} 題
        </template>
        <template v-else-if="loading">正在挑一題</template>
        <template v-else>資料結構，示範題</template>
      </p>

      <div class="min-w-0 flex-1" aria-live="polite">
        <div v-if="loading" aria-hidden="true" class="space-y-3">
          <USkeleton class="h-4 w-full bg-current/15" />
          <USkeleton class="h-4 w-2/3 bg-current/15" />
        </div>
        <RenderBoundary v-else label="題幹">
          <QuestionText
            :key="shown?.externalId"
            :value="shown ? splitPoints(shown.contentMd).body : DEMO"
            kind="stem"
          />
        </RenderBoundary>
      </div>

      <div class="mt-6 flex flex-wrap gap-3 font-sans">
        <AppButton
          size="lg"
          :to="shown ? `/questions/${encodeURIComponent(shown.externalId)}` : '/questions'"
          :trailing-icon="icons.next"
          class="bg-(--board-ink)! text-(--board)! hover:bg-(--board-ink)/90! focus-visible:outline-(--board-ink)!"
        >
          {{ shown ? "做這一題" : "瀏覽考古題" }}
        </AppButton>
        <AppButton
          v-if="pool.length > 1"
          intent="ghost"
          size="lg"
          class="text-(--board-ink)! hover:bg-white/10! focus-visible:outline-(--board-ink)!"
          @click="at++"
        >
          換一題
        </AppButton>
        <AppButton
          v-else-if="isError"
          intent="ghost"
          size="lg"
          :loading="isFetching"
          class="text-(--board-ink)! hover:bg-white/10! focus-visible:outline-(--board-ink)!"
          @click="refetch()"
        >
          重新載入
        </AppButton>
      </div>
    </AppBoard>
  </section>
</template>
