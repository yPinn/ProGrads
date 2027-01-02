<script setup lang="ts">
import { computed } from "vue";
import type { PaperStanding, PaperTestQuestion } from "@prograds/shared";
import { paperStanding, reachableTotals } from "~/utils/paper-standing";

const props = defineProps<{
  groups: PaperStanding[];
  questions: PaperTestQuestion[];
  score: { min: number; max: number };
  year: number;
}>();

const totals = computed(() => reachableTotals(props.questions));
const rows = computed(() =>
  props.groups.map((group) => ({
    ...group,
    ...paperStanding(props.score, group, totals.value),
  })),
);
</script>

<template>
  <AppCard as="section" class="mb-section space-y-3">
    <h2 class="font-serif text-title-sm">{{ year - 1911 }} 學年度台聯大成績對照</h2>
    <p class="text-muted text-small">這是在家練習的結果，僅供對照當年成績，不預測是否錄取。</p>
    <section v-for="row in rows" :key="row.admissionCode" class="space-y-2 tabular-nums">
      <h3 class="font-semibold">{{ row.admissionCode }} {{ row.group }}</h3>
      <p>
        採計本卷（{{ row.paperCode }}）時，換算級分為 <strong>{{ row.grade }}</strong
        >。
      </p>
      <p v-if="row.rank !== null">
        高於當年至少 {{ row.rank }}% 的非零分考卷（共 {{ row.parameters.nonzero }} 份）。
      </p>
      <p v-for="line in row.cutoffs" :key="line.label">
        {{ line.label }}最低 {{ line.cutoff }} 分<template v-if="line.raw !== undefined"
          >（本卷原始分數至少 {{ line.raw }} 分）</template
        >，{{ line.difference }}。
      </p>
      <p class="text-muted text-small">
        <AppLink :to="row.sourceUrl" inline>官方錄取標準</AppLink>、<AppLink
          :to="row.parametersUrl"
          inline
          >官方級分參數</AppLink
        >
      </p>
    </section>
  </AppCard>
</template>
