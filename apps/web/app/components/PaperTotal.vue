<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import type { WrittenTotal } from "@prograds/shared";
import { paperRecords, writtenTotal } from "~/utils/written-total";

const props = defineProps<{
  rule: WrittenTotal;
  slug: string;
  school: { name: string; slug: string };
  year: number;
  score: { min: number; max: number; total: number } | null;
}>();

const storage = paperRecords(props.rule, props.school.slug, props.year);
const state = ref<ReturnType<typeof storage.save>>();
const summary = computed(() => writtenTotal(props.rule, state.value?.records ?? []));
onMounted(() => {
  watch(
    () => props.score,
    (score) => {
      state.value = score ? storage.save(props.slug, score) : storage.load();
    },
    { immediate: true },
  );
});

function range({ min, max }: { min: number; max: number }) {
  return min === max ? String(min) : `${min}–${max}`;
}
</script>

<template>
  <AppCard
    v-if="score || state?.records.length || state?.failed"
    as="section"
    class="mb-section space-y-3 tabular-nums"
  >
    <h2 class="font-serif text-title-sm">
      {{ year - 1911 }} 學年度{{ school.name }} {{ rule.admissionCode }} {{ rule.name }}
    </h2>
    <p>
      當年最低錄取總分 <strong>{{ rule.regular.toFixed(2) }}／{{ summary.total }}</strong>
    </p>
    <template v-if="state?.records.length">
      <p role="status">
        已完成 {{ state.records.length }}／{{ rule.papers.length }} 科，採計
        <strong>{{ range(summary) }} 分</strong>。
        <template v-if="summary.remaining">
          其餘科目採計滿分 {{ summary.remaining }} 分，還需 {{ range(summary.need) }} 分。
          <template v-if="summary.need.min > summary.remaining"
            >剩餘科目即使滿分也無法達到當年最低錄取總分。</template
          >
          <template v-else-if="summary.need.max > summary.remaining"
            >若已考科目按下限計，剩餘科目即使滿分仍不足。</template
          >
          <template v-if="summary.need.min === 0"
            >已完成科目的採計分數{{ summary.status }}當年最低錄取總分。</template
          >
        </template>
        <template v-else-if="summary.status === '未達到'"
          >距當年最低錄取總分還差 {{ range(summary.need) }} 分。</template
        >
        <template v-else>{{ summary.status }}當年最低錄取總分。</template>
      </p>
      <ul class="space-y-2 text-small">
        <li v-for="p in summary.papers" :key="p.slug">
          <template v-if="p.score && p.contribution">
            {{ p.name }}
            <template v-if="p.factor === 1">{{ range(p.score) }}／{{ p.maximum }} 分</template>
            <template v-else
              >{{ range(p.score) }} 分，以 {{ p.factor * 100 }}% 採計得
              {{ range(p.contribution) }}／{{ p.maximum }} 分</template
            >
            <time class="text-muted ml-2" :datetime="p.score.date">{{
              new Date(p.score.date).toLocaleString("zh-TW")
            }}</time>
          </template>
          <template v-else>
            <AppLink :to="'/questions/paper/' + p.id" inline>{{ p.name }}</AppLink>
            尚未完成，<template v-if="p.factor !== 1">以 {{ p.factor * 100 }}% 採計，</template>滿分
            {{ p.maximum }} 分
          </template>
        </li>
      </ul>
      <AppButton size="sm" intent="secondary" @click="state = storage.clear()"
        >清除本組成績</AppButton
      >
    </template>
    <p v-else-if="state && !state.failed" role="status">已清除本組成績。</p>
    <p v-if="state?.failed" role="alert" class="text-error-ink text-small">
      {{ state.records.length ? "本次成績無法儲存，僅在本頁顯示。" : "無法清除瀏覽器中的成績。" }}
    </p>
    <p class="text-muted text-small">
      每科只在此瀏覽器保留最近一次成績與時間，不儲存作答內容。換裝置或清除瀏覽器資料後，將無法查看這些成績。
    </p>
    <p class="text-muted text-small">在家練習的結果僅供對照，不預測是否錄取。</p>
    <p class="text-small">
      <AppLink :to="rule.prospectusUrl" inline>官方招生簡章</AppLink>、
      <AppLink :to="rule.sourceUrl" inline>官方錄取情況一覽表</AppLink>
    </p>
  </AppCard>
</template>
