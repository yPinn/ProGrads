<script setup lang="ts">
import type { AdmissionRound, AdmissionRoundPaper } from "@prograds/shared";
import { computed } from "vue";
import { useAdmissionCompare } from "~/composables/useAdmissionCompare";
import {
  admissionFigures,
  channelLine,
  choiceOptions,
  isShared,
  noPapersLine,
  roundsOfYear,
  scoringLine,
  sharedFirst,
  sharedSubjects,
  yearsOf,
} from "~/utils/admission-summary";
import { seasonLine } from "~/utils/admission-season";
import { icons } from "~/utils/icons";

// Picked departments in one joined table: a row is a fact, a column is a group. Each department
// shows its newest year, because schools publish at different times.
const props = defineProps<{
  picks: string[];
  schoolNames: Record<string, string>;
  practicable: Set<string>;
}>();
const emit = defineEmits<{ remove: [id: string] }>();

const loaded = useAdmissionCompare(() => props.picks);
const departments = computed(() =>
  loaded.value.map((c) => ({
    ...c,
    schoolName: props.schoolNames[c.school] ?? c.school,
    rows: roundsOfYear(c.groups, yearsOf(c.groups)[0]),
  })),
);
const cols = computed(() =>
  departments.value.flatMap((c) =>
    c.rows.map((row, i) => ({
      ...row,
      // A stronger rule where the next department starts.
      edge: i === 0 ? "border-accented border-l" : "border-default border-l",
      figures: admissionFigures(row.r),
    })),
  ),
);
const shared = computed(() => sharedSubjects(cols.value.map((c) => c.r)));

// A paper named after its one subject needs a single line.
const isOwnSubject = (p: AdmissionRoundPaper) =>
  p.subjects.length === 1 && p.subjects[0]?.name === p.name;

const facts: { label: string; text: (r: AdmissionRound) => string }[] = [
  { label: "採計方式", text: (r) => scoringLine(r) || "未註明" },
  { label: "同分參酌", text: (r) => r.tiebreak.join("、") || "未註明" },
  { label: "費用與公告", text: (r) => seasonLine(r.season) || "未公布" },
];
</script>

<template>
  <div>
    <p v-if="shared.size" class="text-muted text-small mb-3 select-none">
      <span class="marker text-default">螢光筆</span> 表示這幾組都必考的科目
    </p>

    <div
      v-if="cols.length"
      class="border-accented relative w-fit max-w-full overflow-x-auto rounded-card border bg-(--surface-card)"
    >
      <table
        class="table-fixed border-collapse text-left"
        :style="{ width: `${7 + cols.length * 12.5}rem` }"
      >
        <caption class="sr-only">
          並排對照各系所組別的名額、考科與採計方式
        </caption>
        <colgroup>
          <col class="w-28" />
          <col v-for="c in cols" :key="c.id" />
        </colgroup>
        <thead>
          <tr class="align-top">
            <td class="sticky left-0 z-10 bg-(--surface-card)" />
            <template v-for="c in departments" :key="c.id">
              <th
                v-if="c.rows.length"
                :colspan="c.rows.length"
                scope="colgroup"
                class="border-accented border-l px-4 pt-3 pb-2 font-normal"
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <p class="text-muted text-small">{{ c.schoolName }}</p>
                    <p class="font-semibold">{{ c.deptName }}</p>
                  </div>
                  <IconButton
                    :icon="icons.close"
                    :label="`移除 ${c.schoolName} ${c.deptName}`"
                    class="-mt-1 -mr-3"
                    @click="emit('remove', c.id)"
                  />
                </div>
              </th>
            </template>
          </tr>
        </thead>
        <tbody
          class="text-small [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_th]:sticky [&_th]:left-0 [&_th]:z-10 [&_th]:bg-(--surface-card) [&_th]:px-4 [&_th]:py-3 [&_th]:align-top [&_th]:font-normal [&_th]:text-muted [&_th]:select-none [&_tr]:border-t [&_tr]:border-default"
        >
          <tr>
            <th scope="row">學年</th>
            <td v-for="c in cols" :key="c.id" class="tabular-nums" :class="c.edge">
              {{ c.r.year }}
            </td>
          </tr>
          <tr>
            <th scope="row">組別</th>
            <td v-for="c in cols" :key="c.id" :class="c.edge">
              <p class="text-body font-semibold">{{ c.name }}</p>
              <p class="text-muted">{{ channelLine(c.r) }}</p>
            </td>
          </tr>
          <tr>
            <th scope="row">考科</th>
            <td v-for="c in cols" :key="c.id" class="text-body" :class="c.edge">
              <ul v-if="c.r.papers.length" class="space-y-1.5">
                <li v-for="p in sharedFirst(c.r.papers, shared)" :key="p.name">
                  <template v-if="!isOwnSubject(p)">
                    {{ p.name }}
                    <p v-if="choiceOptions(p)" class="text-muted text-small">
                      {{ choiceOptions(p) }}
                    </p>
                  </template>
                  <span class="flex flex-wrap gap-x-3" :class="!isOwnSubject(p) && 'text-small'">
                    <PracticeSubject
                      v-for="s in p.subjects"
                      :key="s.slug"
                      :subject="s"
                      :practicable="practicable.has(s.slug)"
                      :class="isShared(p, s.slug, shared) && 'marker'"
                    />
                  </span>
                </li>
              </ul>
              <span v-else class="text-muted text-small">{{ noPapersLine(c.r) }}</span>
            </td>
          </tr>
          <tr v-for="(f, i) in cols[0]?.figures" :key="f.label">
            <th scope="row" class="leading-9!">{{ f.label }}</th>
            <td v-for="c in cols" :key="c.id" :class="c.edge">
              <AdmissionFigureText v-if="c.figures[i]" :figure="c.figures[i]" />
            </td>
          </tr>
          <tr v-for="fact in facts" :key="fact.label">
            <th scope="row">{{ fact.label }}</th>
            <td v-for="c in cols" :key="c.id" :class="c.edge">{{ fact.text(c.r) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <template v-for="c in departments" :key="c.id">
      <USkeleton v-if="c.pending" class="mt-3 h-24 w-full max-w-md" />
      <p
        v-else-if="!c.rows.length"
        class="text-muted text-small mt-3 flex flex-wrap items-center gap-3"
      >
        {{ c.schoolName }} {{ c.deptName }} {{ c.failed ? "載入失敗" : "還沒有報名資料" }}
        <AppButton v-if="c.failed" intent="secondary" size="sm" @click="c.retry()"
          >重新載入</AppButton
        >
        <AppButton intent="ghost" size="sm" @click="emit('remove', c.id)">移除</AppButton>
      </p>
    </template>
  </div>
</template>
