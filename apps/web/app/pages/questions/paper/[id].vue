<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { useNotFoundPage } from "~/composables/useNotFoundPage";
import { usePaperTest } from "~/composables/usePaperTest";
import { useStopwatch } from "~/composables/useStopwatch";
import { QUESTION_TYPE_LABELS } from "~/utils/question-labels";
import { ADMISSION_TYPE_LABELS } from "~/utils/admission-labels";
import {
  allowsSeveral,
  answerLine,
  autoPoints,
  gradePaper,
  isAnswerRight,
  isAutoGradable,
  minimumPoints,
  selfPoints,
} from "~/utils/paper-grading";
import { fitsBoard, splitPoints } from "~/utils/question-stem";
import { icons } from "~/utils/icons";
import type { PaperTestQuestion } from "@prograds/shared";
// KaTeX styles this route's MDC-rendered math; scoped here so it code-splits with the page.
import "katex/dist/katex.min.css";

const route = useRoute();
const examSubjectId = computed(() => String(route.params.id));
const { data: paper, isPending, isError, error, refetch, suspense } = usePaperTest(examSubjectId);

useNotFoundPage({ error, suspense }, "找不到考卷");

useSeoMeta({
  title: () =>
    paper.value
      ? `${paper.value.examSubject.name} ${paper.value.exam.school.name} ${paper.value.exam.year} 測驗`
      : "研究所考古題整卷測驗",
  description: () =>
    paper.value
      ? `練習${paper.value.exam.school.name}${paper.value.exam.year} 學年${paper.value.examSubject.name}歷屆考卷，交卷後對答案。`
      : undefined,
});

const timer = useStopwatch();
// externalId → chosen labels (array supports 複選). Local only; nothing is persisted.
const answers = ref<Record<string, string[]>>({});
const selfGrades = ref<Record<string, string>>({});
const submitted = ref(false);

// Start the clock once the paper arrives (and not after a finished attempt). Immediate, because on
// a direct visit the paper is already there when the client takes over. Client-only: an interval has
// no business running on the server.
watch(
  paper,
  (p) => {
    if (import.meta.client && p && !submitted.value && !timer.running.value) timer.start();
  },
  { immediate: true },
);

const picksOf = (q: PaperTestQuestion): string[] => answers.value[q.externalId] ?? [];
function setPicks(q: PaperTestQuestion, labels: string[]): void {
  answers.value = { ...answers.value, [q.externalId]: labels };
}

const gradable = computed(() => (paper.value?.questions ?? []).filter(isAutoGradable));
// A disputed question with a deduction counts too: left blank, it is settled at 0.
const answerable = computed(() =>
  (paper.value?.questions ?? []).filter((q) => q.deduction || isAutoGradable(q)),
);
const answeredCount = computed(() => answerable.value.filter((q) => picksOf(q).length > 0).length);

const isQuestionCorrect = (q: PaperTestQuestion): boolean => isAnswerRight(q, picksOf(q));
const result = computed(() =>
  gradePaper(paper.value?.questions ?? [], answers.value, selfGrades.value),
);
const score = computed(() => result.value.score);
const simulated = computed(() =>
  paper.value?.questions.some((q) => q.scoring === "per_option" && !q.deduction),
);
const penalized = computed(() => paper.value?.questions.some((q) => q.deduction));
const rulesKnown = computed(() =>
  paper.value?.questions.every((q) => q.scoring || !q.choices.length),
);
const formatPoints = (n: number) => Number(n.toFixed(2));

function selfGradeError(q: PaperTestQuestion) {
  const value = selfGrades.value[q.externalId];
  if (
    value?.trim() &&
    q.points !== null &&
    selfPoints(value, q.points, minimumPoints(q)) === null
  ) {
    return `請填入 ${minimumPoints(q)} 到 ${q.points} 之間的分數，或留空待評。`;
  }
}

// Timer display. With a paper time limit (durationMinutes) it counts DOWN (剩餘 → 超時); without a
// limit it counts up. After 交卷 it shows total time used. Source of truth stays the count-up
// stopwatch; remaining is derived, so overtime keeps ticking (never clamps) as a visible penalty.
const limitSec = computed(() =>
  paper.value?.durationMinutes ? paper.value.durationMinutes * 60 : null,
);
const elapsedSec = computed(() => Math.floor(timer.elapsedMs.value / 1000));
const remainingSec = computed(() =>
  limitSec.value === null ? null : limitSec.value - elapsedSec.value,
);
const overtime = computed(() => remainingSec.value !== null && remainingSec.value < 0);

function fmtClock(sec: number): string {
  const s = Math.abs(Math.trunc(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${pad(m)}:${pad(ss)}`;
}
const timerText = computed(() => {
  if (submitted.value) return `用時 ${fmtClock(elapsedSec.value)}`;
  if (remainingSec.value === null) return fmtClock(elapsedSec.value); // count-up (no limit)
  return overtime.value
    ? `超時 ${fmtClock(remainingSec.value)}`
    : `剩餘 ${fmtClock(remainingSec.value)}`;
});
const timerClass = computed(() =>
  submitted.value ? "text-muted" : overtime.value ? "text-error-ink" : "text-default",
);

// 交卷 is a soft gate, not a hard block: this is self-paced practice, not a proctored exam, so
// skipping questions on purpose is legitimate. An unanswered attempt still just needs a nudge —
// confirm, don't refuse.
const unansweredCount = computed(() => answerable.value.length - answeredCount.value);
const showUnansweredConfirm = ref(false);

function finishSubmit(): void {
  submitted.value = true;
  timer.stop();
  if (import.meta.client) window.scrollTo({ top: 0, behavior: "smooth" });
}
function submit(): void {
  if (submitted.value) return;
  if (unansweredCount.value > 0) {
    showUnansweredConfirm.value = true;
    return;
  }
  finishSubmit();
}
function confirmSubmitAnyway(): void {
  showUnansweredConfirm.value = false;
  finishSubmit();
}
function restart(): void {
  answers.value = {};
  selfGrades.value = {};
  submitted.value = false;
  timer.reset();
  timer.start();
  if (import.meta.client) window.scrollTo({ top: 0, behavior: "smooth" });
}

// Render each 題組 passage once, above its first question (paper order).
const passageAnchors = computed(() => {
  const anchors = new Set<string>();
  let prev: string | null = null;
  for (const q of paper.value?.questions ?? []) {
    if (q.group && q.group !== prev && q.groupPassageMd) anchors.add(q.externalId);
    prev = q.group ?? null;
  }
  return anchors;
});

// Stems as shown: marks moved beside the number, long ones on paper instead of the blackboard.
const sheets = computed(() =>
  (paper.value?.questions ?? []).map((q) => {
    const { points, body } = splitPoints(q.contentMd);
    return {
      q,
      earned: submitted.value && score.value ? autoPoints(q, picksOf(q)) : null,
      points: q.points === null ? points : `${q.points} 分`,
      body,
      onBoard: fitsBoard(body),
      multiple: allowsSeveral(q, paper.value?.questions),
    };
  }),
);

// One shared dialog for the whole paper (not one per question) — reportingQuestionId tracks
// which question it's currently reporting on; closing the dialog clears it back to null.
const reportingQuestionId = ref<string | null>(null);
const reportDialogOpen = computed({
  get: () => reportingQuestionId.value !== null,
  set: (v: boolean) => {
    if (!v) reportingQuestionId.value = null;
  },
});
</script>

<template>
  <UContainer class="py-page">
    <div class="mx-auto max-w-reading">
      <AppLink to="/questions" class="text-muted text-small">← 回考古題</AppLink>

      <QueryState :pending="isPending" :error="isError ? error : null" @retry="refetch">
        <template #loading>
          <div class="mt-6 space-y-3">
            <USkeleton class="h-10 w-2/3" />
            <USkeleton class="h-40 w-full" />
            <USkeleton class="h-40 w-full" />
          </div>
        </template>

        <div v-if="paper">
          <!-- Pinned control bar: timer + progress + 交卷. After submit it flips to the score summary.
               top-nav pins it directly below the global nav bar (both consume --spacing-nav). -->
          <div
            class="bg-default/80 border-default sticky top-nav z-10 mb-section border-b py-control backdrop-blur"
          >
            <div class="flex flex-wrap items-center justify-between gap-control">
              <div class="min-w-0">
                <h1 class="font-serif text-body tracking-tight truncate">
                  {{ paper.examSubject.name }}
                </h1>
                <p class="text-muted text-caption">
                  {{ paper.exam.school.name }} {{ paper.exam.year }} ·
                  <template v-if="paper.exam.admissionType !== 'exam'"
                    >{{ ADMISSION_TYPE_LABELS[paper.exam.admissionType] }} ·
                  </template>
                  {{ paper.questions.length }} 題<span v-if="paper.durationMinutes">
                    · 限時 {{ paper.durationMinutes }} 分</span
                  >
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-control">
                <span
                  class="text-body font-medium tabular-nums"
                  :class="timerClass"
                  :aria-label="limitSec === null ? '作答計時' : '剩餘作答時間'"
                >
                  <UIcon :name="icons.timer" class="mr-1 align-[-2px]" />{{ timerText }}
                </span>

                <template v-if="!submitted">
                  <span v-if="answerable.length > 0" class="text-muted text-caption tabular-nums"
                    >已答 {{ answeredCount }}/{{ answerable.length }}</span
                  >
                  <AppButton intent="primary" size="sm" @click="submit">交卷</AppButton>
                </template>
                <template v-else>
                  <p
                    role="status"
                    class="text-error-ink relative text-title-sm font-semibold tabular-nums"
                  >
                    <template v-if="score">
                      {{ score.undecided ? "可能得分" : "得分" }} {{ formatPoints(score.min)
                      }}<template v-if="score.undecided">–{{ formatPoints(score.max) }}</template
                      ><span class="text-muted text-small">／{{ formatPoints(score.total) }}</span>
                      <span v-if="score.selfGraded" class="text-muted text-caption"
                        >（含自評 {{ score.selfGraded }} 題）</span
                      >
                    </template>
                    <template v-else-if="gradable.length"
                      >答對 {{ result.correct }}／{{ gradable.length }} 題</template
                    >
                    <template v-else>無可自動批改的題目</template>
                    <PenMark kind="underline" class="absolute -bottom-2 left-0 h-2 w-full" />
                  </p>
                  <AppButton intent="secondary" size="sm" @click="restart">再測一次</AppButton>
                </template>
              </div>
            </div>
          </div>

          <p
            v-if="!submitted && overtime"
            class="text-error-ink text-small mb-2 flex items-center gap-2"
            role="status"
          >
            <UIcon :name="icons.overtime" class="shrink-0" aria-hidden="true" />
            時間到，可以交卷了。
          </p>
          <p v-if="!score" class="text-muted text-small mb-2">
            配分不完整，{{ gradable.length ? "只統計自動批改時全對的題數" : "交卷後可對照解答" }}。
          </p>
          <p v-else-if="!submitted" class="text-muted text-small mb-2 select-none">
            交卷後顯示答案，{{
              penalized
                ? "倒扣方式見各題，倒扣題整題空白得 0 分，整卷最低 0 分。"
                : rulesKnown && paper?.questions.some((q) => q.choices.length)
                  ? "選擇題答錯不倒扣。"
                  : ""
            }}未自動批改的題目可自行評分。
          </p>
          <p v-else-if="score.undecided" class="text-muted text-small mb-2">
            <template v-if="penalized"
              >待評題按最低分到滿分計算，已作答的倒扣題可能得負分。</template
            ><template v-else>還有 {{ formatPoints(score.undecided) }} 分待評。</template
            >可在題目下方自評，留空則保留得分範圍。
          </p>
          <p v-if="score && !rulesKnown" class="text-muted text-small mb-2">
            這份考卷的倒扣規則還沒登錄完整，未登錄的題目答錯先以 0 分計，分數可能偏高。
          </p>
          <p v-if="score && simulated" class="text-muted text-small mb-2">
            逐選項計分按選項均分，選對或正確略過各得一份，整題空白得 0
            分。原卷若沒有列明各選項配分，這就是模擬值。
          </p>

          <PaperTotal
            v-if="score && paper.writtenTotal"
            :rule="paper.writtenTotal"
            :slug="paper.examSubject.slug"
            :year="paper.exam.year"
            :school="paper.exam.school"
            :score="submitted ? score : null"
          />

          <PaperStandings
            v-if="submitted && score && paper.standings?.length"
            :groups="paper.standings"
            :questions="paper.questions"
            :score="score"
            :year="paper.exam.year"
          />

          <p v-if="paper.sourceUrl" class="text-muted text-small mb-section">
            <AppLink :to="paper.sourceUrl" inline>官方考卷</AppLink>
          </p>

          <ol class="space-y-section">
            <li
              v-for="({ q, points, body, onBoard, multiple, earned }, i) in sheets"
              :key="q.externalId"
            >
              <!-- 題組文章：每組僅在首題上方呈現一次。 -->
              <QuestionPassage
                v-if="passageAnchors.has(q.externalId) && q.groupPassageMd"
                :value="q.groupPassageMd"
                label="題組文章"
                class="mb-section"
              />

              <div class="mb-2 flex flex-wrap items-center gap-2 select-none">
                <h2 class="font-serif text-title-sm tracking-tight">第 {{ q.number }} 題</h2>
                <span v-if="points" class="text-muted text-small tabular-nums">{{ points }}</span>
                <AppBadge intent="meta" size="sm">{{ QUESTION_TYPE_LABELS[q.type] }}</AppBadge>
                <PenMark
                  v-if="submitted && isAutoGradable(q) && q.scoring !== 'per_option'"
                  :kind="isQuestionCorrect(q) ? 'check' : 'cross'"
                  :seed="i"
                  class="text-error-ink size-7"
                />
                <AppBadge v-if="score && q.scoring === 'per_option'" intent="meta" size="sm"
                  >逐選項計分</AppBadge
                >
                <span v-if="score && q.deduction && q.points" class="text-muted text-small">
                  <template v-if="q.scoring === 'per_option'"
                    >每選項判對得 {{ formatPoints(q.points / q.choices.length) }} 分，判錯扣
                    {{ q.deduction }} 分</template
                  >
                  <template v-else>答錯扣 {{ q.deduction }} 分</template>
                </span>
                <span v-if="earned !== null" class="text-error-ink text-small tabular-nums">
                  得 {{ formatPoints(earned) }} 分
                </span>
                <IconButton
                  :icon="icons.report"
                  :label="`回報錯誤：第 ${q.number} 題`"
                  class="ml-auto"
                  @click="reportingQuestionId = q.externalId"
                />
              </div>

              <p
                v-if="!submitted && q.choices.length && !isAutoGradable(q)"
                class="text-muted text-small mb-2 select-none"
              >
                這題答案有爭議，不自動批改。
              </p>
              <RenderBoundary v-if="onBoard" label="題目">
                <AppBoard :value="body" class="p-5 sm:p-6" />
              </RenderBoundary>
              <QuestionPassage v-else :value="body" label="題目" />

              <!-- 交卷後才揭曉：選項批改、結果與解析。 -->
              <AppCard v-if="q.choices.length || (submitted && q.explanation)" class="mt-3 sm:p-6">
                <QuestionChoices
                  v-if="q.choices.length"
                  :model-value="picksOf(q)"
                  :choices="q.choices"
                  :name="q.externalId"
                  :multiple="multiple"
                  :revealed="submitted"
                  :graded="isAutoGradable(q)"
                  @update:model-value="setPicks(q, $event)"
                />
                <AppButton
                  v-if="!submitted && q.deduction && !multiple && picksOf(q).length"
                  intent="ghost"
                  size="sm"
                  @click="setPicks(q, [])"
                  >取消作答</AppButton
                >
                <p v-if="submitted && q.choices.length" class="mt-4 font-semibold">
                  {{ answerLine(q, picksOf(q)) }}
                </p>
                <QuestionAnswer
                  v-if="submitted && q.explanation"
                  :explanation="q.explanation"
                  as="h3"
                  :class="q.choices.length && 'border-default mt-6 border-t pt-6'"
                />
              </AppCard>
              <UFormField
                v-if="submitted && score && q.points !== null && earned === null"
                class="mt-3"
                :label="`第 ${q.number} 題自評（${q.deduction ? minimumPoints(q) + ' 到 ' : '滿分 '}${q.points} 分，選填）`"
                :error="selfGradeError(q)"
              >
                <UInput
                  v-model="selfGrades[q.externalId]"
                  :inputmode="q.deduction ? 'text' : 'decimal'"
                  placeholder="待評"
                  class="w-32"
                />
              </UFormField>
            </li>
          </ol>

          <div v-if="!submitted" class="mt-10 flex justify-center">
            <AppButton intent="primary" size="lg" @click="submit">交卷</AppButton>
          </div>
        </div>
      </QueryState>
    </div>

    <!-- TODO: one-off UModal for now; extract an AppConfirmModal when a second confirm-dialog
         consumer shows up (this is the app's first, no shared pattern to abstract yet). Lives
         here (not as a template sibling) only to keep a single template root — UModal portals
         its content out via Teleport, so its DOM position doesn't affect layout. -->
    <UModal
      v-model:open="showUnansweredConfirm"
      title="確定交卷？"
      :description="`還有 ${unansweredCount} 題沒作答。`"
    >
      <template #footer="{ close }">
        <div class="flex w-full justify-end gap-2">
          <AppButton intent="ghost" @click="close">繼續作答</AppButton>
          <AppButton intent="primary" @click="confirmSubmitAnyway">交卷</AppButton>
        </div>
      </template>
    </UModal>

    <ErrorReportDialog
      v-if="reportingQuestionId"
      v-model:open="reportDialogOpen"
      :question-external-id="reportingQuestionId"
    />
  </UContainer>
</template>
