<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, useTemplateRef } from "vue";
import { useRoute } from "vue-router";
import { useNotFoundPage } from "~/composables/useNotFoundPage";
import { usePaperTest } from "~/composables/usePaperTest";
import { useQuestion } from "~/composables/useQuestion";
import { ADMISSION_TYPE_LABELS } from "~/utils/admission-labels";
import { icons } from "~/utils/icons";
import { allowsSeveral, answerLine, isAnswerRight, isAutoGradable } from "~/utils/paper-grading";
import { QUESTION_TYPE_LABELS } from "~/utils/question-labels";
import { fitsBoard, markBlank, splitPoints } from "~/utils/question-stem";
// KaTeX styles only this page's MDC-rendered math; scoped here so it code-splits with the route.
import "katex/dist/katex.min.css";

const route = useRoute();
const externalId = computed(() => String(route.params.externalId));

const { data: q, isPending, isError, error, refetch, suspense } = useQuestion(externalId);

// The whole paper only decides whether several choices may be picked (see allowsSeveral), so it
// loads after the page and never holds it up.
// shortcut: downloads a whole paper for one yes/no; drop it once the content files state it.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const { data: paper } = usePaperTest(() => q.value?.examSubject.id ?? "", {
  enabled: () => mounted.value && !!q.value?.choices.length,
});
const multiple = computed(() => !!q.value && allowsSeveral(q.value, paper.value?.questions));
const graded = computed(() => !!q.value && isAutoGradable(q.value));

// One question is a quick attempt: pick, show the answer, compare. Nothing is stored.
const picks = ref<string[]>([]);
const showAnswer = ref(false);
const hasAnswer = computed(() => !!q.value && (!!q.value.explanation || !!q.value.choices.length));
const isRight = computed(
  () => graded.value && !!picks.value.length && !!q.value && isAnswerRight(q.value, picks.value),
);
const answerAction = computed(() => {
  if (!showAnswer.value) return "顯示答案";
  return picks.value.length ? "重新作答" : "收起答案";
});
const sheet = useTemplateRef<HTMLElement>("sheet");
function toggleAnswer() {
  showAnswer.value = !showAnswer.value;
  if (!showAnswer.value) picks.value = [];
  // From the bottom bar the choices can be off screen; go to them so the result shows at once.
  const top = sheet.value?.getBoundingClientRect().top ?? 0;
  if (showAnswer.value && top > window.innerHeight * 0.6) {
    window.scrollBy({ top: top - 80, behavior: "smooth" });
  }
}

const stem = computed(() => splitPoints(q.value?.contentMd ?? ""));
const passage = computed(() => q.value?.groupPassageMd ?? "");
// What fits goes on the blackboard; a shared passage or a long stem is printed on paper instead.
const onPaper = computed(() => {
  if (!q.value) return "";
  if (passage.value) return markBlank(passage.value, q.value.number);
  return fitsBoard(stem.value.body) ? "" : stem.value.body;
});
const source = computed(() =>
  q.value ? `${q.value.exam.school.name} ${q.value.exam.year}，${q.value.examSubject.name}` : "",
);
const place = computed(() =>
  [`第 ${q.value?.number} 題`, stem.value.points].filter(Boolean).join("，"),
);

const showPassage = ref(false);
const showReportDialog = ref(false);
watch(externalId, () => {
  showAnswer.value = false;
  picks.value = [];
});

useNotFoundPage({ error, suspense }, "找不到題目");

// The paper leads the title (school + year as source) for searchability.
useSeoMeta({
  title: () =>
    q.value
      ? `${q.value.examSubject.name} ${q.value.exam.school.name} ${q.value.exam.year} 第 ${q.value.number} 題`
      : "研究所考古題",
  description: () =>
    q.value
      ? `練習${q.value.exam.school.name}${q.value.exam.year} 學年${q.value.examSubject.name}考古題第 ${q.value.number} 題，查看題目與解析。`
      : undefined,
});

// Same-paper prev/next via arrow keys (prev/next come from the detail API). Ignore modifier
// keys / already-handled events, and arrows that move between choices inside the answer sheet.
function onArrowNav(e: KeyboardEvent) {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === "ArrowLeft" && q.value?.prev) navigateTo(`/questions/${q.value.prev.externalId}`);
  else if (e.key === "ArrowRight" && q.value?.next)
    navigateTo(`/questions/${q.value.next.externalId}`);
}
onMounted(() => window.addEventListener("keydown", onArrowNav));
onBeforeUnmount(() => window.removeEventListener("keydown", onArrowNav));
</script>

<template>
  <div>
    <UContainer class="max-w-176 py-0 sm:py-8 lg:max-w-(--ui-container)">
      <QueryState :pending="isPending" :error="isError ? error : null" @retry="refetch">
        <template #loading>
          <div class="grid gap-8 py-6 lg:grid-cols-2">
            <USkeleton class="h-72 w-full lg:h-110" />
            <USkeleton class="h-72 w-full lg:h-110" />
          </div>
        </template>

        <article v-if="q">
          <div
            class="grid items-start gap-8"
            :class="onPaper ? 'lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : 'lg:grid-cols-2'"
          >
            <!-- What to read: stays in view while the answer side scrolls. -->
            <div class="@container min-w-0 lg:sticky lg:top-[calc(var(--spacing-nav)+1.5rem)]">
              <QuestionPassage
                v-if="onPaper"
                :value="onPaper"
                :label="passage ? '題組文章' : '題目'"
                scroll
                :clamp="!!passage"
                class="max-sm:-mx-5 max-sm:*:rounded-none max-sm:*:border-x-0"
              >
                <template #header>
                  <h1>{{ source }}</h1>
                  <p class="shrink-0 tabular-nums">{{ passage ? "題組文章" : place }}</p>
                </template>
              </QuestionPassage>
              <RenderBoundary v-else label="題目">
                <AppBoard
                  :value="stem.body"
                  class="px-5 py-6 max-sm:-mx-5 max-sm:rounded-none max-sm:border-x-0 sm:min-h-[42cqi] sm:p-8 lg:max-h-[calc(100dvh-var(--spacing-nav)-6.5rem)] lg:min-h-[75cqi] lg:overflow-y-auto"
                >
                  <template #header>
                    <div
                      class="text-small mb-4 flex justify-between gap-4 font-sans opacity-85 select-none"
                    >
                      <h1>{{ source }}</h1>
                      <p class="shrink-0 tabular-nums">{{ place }}</p>
                    </div>
                  </template>
                </AppBoard>
              </RenderBoundary>

              <!-- Same-paper neighbours; also on the left and right arrow keys. -->
              <nav
                class="mt-3 flex items-center justify-between max-lg:hidden"
                aria-label="同卷題目切換"
              >
                <AppButton
                  intent="ghost"
                  size="lg"
                  class="-ml-3"
                  :to="q.prev ? `/questions/${q.prev.externalId}` : undefined"
                  :disabled="!q.prev"
                  :icon="icons.prev"
                  :aria-label="q.prev ? `上一題：第 ${q.prev.number} 題` : '已是第一題'"
                >
                  上一題
                </AppButton>
                <AppLink to="/questions" class="text-muted text-small">回考古題</AppLink>
                <AppButton
                  intent="ghost"
                  size="lg"
                  class="-mr-3"
                  :to="q.next ? `/questions/${q.next.externalId}` : undefined"
                  :disabled="!q.next"
                  :trailing-icon="icons.next"
                  :aria-label="q.next ? `下一題：第 ${q.next.number} 題` : '已是最後一題'"
                >
                  下一題
                </AppButton>
              </nav>
            </div>

            <!-- What to do: the question itself when a passage fills the left, choices, answer. -->
            <div class="min-w-0">
              <RenderBoundary v-if="passage" label="題目">
                <AppBoard
                  :value="stem.body"
                  class="mb-4 p-5 max-sm:-mx-5 max-sm:mb-8 max-sm:rounded-none max-sm:border-x-0 sm:p-6"
                >
                  <template #header>
                    <p class="text-small mb-3 font-sans tabular-nums opacity-85 select-none">
                      {{ place }}
                    </p>
                  </template>
                </AppBoard>
              </RenderBoundary>

              <section
                ref="sheet"
                aria-label="作答與解析"
                class="border-default rounded-card sm:border sm:bg-(--surface-card) sm:p-8"
                :class="onPaper && 'lg:p-6'"
              >
                <RenderBoundary v-if="q.choices.length" label="選項">
                  <QuestionChoices
                    :key="q.externalId"
                    v-model="picks"
                    :choices="q.choices"
                    :name="q.externalId"
                    :multiple="multiple"
                    :revealed="showAnswer"
                    :graded="graded"
                    class="sm:-mt-3"
                  />
                </RenderBoundary>
                <p v-else-if="hasAnswer" class="text-toned text-choice select-none">
                  先在紙上作答，再對照解析。
                </p>

                <AppButton
                  v-if="hasAnswer"
                  size="lg"
                  class="mt-4 max-lg:hidden"
                  :intent="showAnswer ? 'secondary' : 'primary'"
                  @click="toggleAnswer"
                >
                  {{ answerAction }}
                </AppButton>
                <p v-else class="text-muted text-small mt-4 select-none">這題還沒有解析。</p>

                <p
                  v-if="q.choices.length"
                  role="status"
                  class="text-body flex items-center gap-2 font-semibold"
                  :class="showAnswer && 'mt-5'"
                >
                  <template v-if="showAnswer">
                    <PenMark v-if="isRight" kind="check" class="text-error-ink size-6" />
                    {{ answerLine(q, picks) }}
                  </template>
                </p>

                <Transition name="fade">
                  <QuestionAnswer
                    v-if="showAnswer && q.explanation"
                    :explanation="q.explanation"
                    class="border-default mt-6 border-t pt-6"
                  />
                </Transition>
              </section>
            </div>
          </div>

          <footer
            class="border-default text-muted text-small mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-t py-3"
          >
            <span class="select-none"
              ><template v-if="q.exam.admissionType !== 'exam'"
                >{{ ADMISSION_TYPE_LABELS[q.exam.admissionType] }}，</template
              >{{ QUESTION_TYPE_LABELS[q.type] }}題</span
            >
            <ul v-if="q.subjects.length" class="flex flex-wrap gap-1.5" aria-label="考科">
              <li v-for="s in q.subjects" :key="s.slug">
                <AppBadge
                  :to="`/questions?subject=${s.slug}`"
                  :aria-label="`練習考科：${s.name}`"
                  >{{ s.name }}</AppBadge
                >
              </li>
            </ul>
            <AppLink v-if="q.sourceUrl" :to="q.sourceUrl" class="sm:ml-auto">官方考卷</AppLink>
            <AppButton
              intent="ghost"
              :icon="icons.report"
              :class="!q.sourceUrl && 'sm:ml-auto'"
              @click="showReportDialog = true"
              >回報錯誤</AppButton
            >
          </footer>
        </article>
      </QueryState>
    </UContainer>

    <!-- Small screens: the same controls within thumb reach. Sticky, not fixed, so it ends with the
         question and never covers the site footer. -->
    <div
      v-if="q"
      class="border-default sticky bottom-0 z-10 border-t bg-default pb-(--safe-bottom) lg:hidden"
    >
      <nav class="mx-auto flex max-w-176 items-center gap-2 px-3 py-2" aria-label="作答與切換題目">
        <IconButton
          :icon="icons.prev"
          label="上一題"
          :to="q.prev ? `/questions/${q.prev.externalId}` : undefined"
          :disabled="!q.prev"
        />
        <AppButton
          v-if="passage"
          intent="ghost"
          size="lg"
          class="min-h-touch flex-1 justify-center"
          @click="showPassage = true"
          >看文章</AppButton
        >
        <AppButton
          size="lg"
          class="min-h-touch flex-1 justify-center"
          :intent="showAnswer ? 'secondary' : 'primary'"
          :disabled="!hasAnswer"
          @click="toggleAnswer"
          >{{ answerAction }}</AppButton
        >
        <IconButton
          :icon="icons.next"
          label="下一題"
          :to="q.next ? `/questions/${q.next.externalId}` : undefined"
          :disabled="!q.next"
        />
      </nav>
    </div>

    <USlideover
      v-if="passage"
      v-model:open="showPassage"
      side="bottom"
      title="題組文章"
      :description="source"
      :ui="{ content: 'max-h-[80dvh]' }"
    >
      <template #body>
        <QuestionText :value="onPaper" kind="passage" class="mx-auto" />
      </template>
    </USlideover>

    <ErrorReportDialog
      v-if="q"
      v-model:open="showReportDialog"
      :question-external-id="q.externalId"
    />
  </div>
</template>
