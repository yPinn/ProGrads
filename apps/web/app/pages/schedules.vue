<script setup lang="ts">
import { computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useSchedules } from "~/composables/useSchedules";
import { useSchools } from "~/composables/useSchools";
import { useWideScreen } from "~/composables/useWideScreen";
import { ADMISSION_EVENT_LABELS } from "~/utils/admission-labels";
import { currentAcademicYear } from "~/utils/academic-year";
import { splitByToday } from "~/utils/schedule-days";
import { toSchoolItems } from "~/utils/select";

useSeoMeta({
  title: "招生日程",
  description: "依日期查詢各校研究所報名起訖、筆試、面試及放榜日期，可篩選學校並切換學年。",
});

// The choices live in the URL, so a filtered list can be shared and bookmarked:
// year=2026 and school=ntu,nthu. The current year and "every school" are left out.
const route = useRoute();
const router = useRouter();

const latestYear = currentAcademicYear(new Date());
const yearOptions = [0, 1, 2, 3].map((back) => ({
  label: `${latestYear - back} 學年`,
  value: latestYear - back,
}));
const year = computed({
  get: () => yearOptions.find((o) => String(o.value) === route.query.year)?.value ?? latestYear,
  set: (y) =>
    void router.push({ query: { ...route.query, year: y === latestYear ? undefined : y } }),
});
const picked = computed({
  get: () =>
    String(route.query.school ?? "")
      .split(",")
      .filter(Boolean),
  set: (slugs) =>
    void router.replace({ query: { ...route.query, school: slugs.join(",") || undefined } }),
});

const { data, isPending, isError, error, refetch } = useSchedules(
  computed(() => ({ year: year.value })),
);

// Schools with events this year, plus the picked ones, which may have none.
const { data: schools } = useSchools();
const schoolItems = computed(() => {
  const listed = new Set([...picked.value, ...(data.value ?? []).map((e) => e.school.slug)]);
  return toSchoolItems(schools.value, "short").filter((s) => listed.has(s.value));
});

const items = computed(() =>
  (data.value ?? []).filter(
    (e) => picked.value.length === 0 || picked.value.includes(e.school.slug),
  ),
);

// Shared with the server render, then corrected: the page may have been cached for a while.
const now = useState("schedules-now", () => Date.now());
onMounted(() => {
  now.value = Date.now();
});
const split = computed(() => splitByToday(items.value, now.value));
const pastLabel = computed(() => {
  const last = split.value.past.at(-1);
  if (!last) return null;
  const label = (name: string) =>
    `已過去的 ${split.value.past.length} 筆，最近一筆是${name}${ADMISSION_EVENT_LABELS[last.event]}`;
  return { short: label(last.school.shortName ?? last.school.name), full: label(last.school.name) };
});

const wide = useWideScreen();
</script>

<template>
  <UContainer class="py-6">
    <header class="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 select-none">
      <h1 class="font-serif text-figure tracking-tight">招生日程</h1>
      <div class="flex gap-2 max-sm:w-full">
        <AppSelectMenu
          v-model="picked"
          multiple
          :items="schoolItems"
          label="學校"
          placeholder="所有學校"
          class="min-w-0 flex-1 sm:w-64 sm:flex-none"
        />
        <USelect v-model="year" :items="yearOptions" aria-label="學年" class="w-32 shrink-0" />
      </div>
    </header>

    <QueryState
      :pending="isPending"
      :error="isError ? error : null"
      :empty="items.length === 0"
      @retry="refetch"
    >
      <template #loading>
        <AppList as="div" class="lg:w-1/2">
          <div v-for="n in 6" :key="n" class="flex items-center gap-4 px-5 py-4">
            <USkeleton class="h-7 w-14 shrink-0" />
            <USkeleton class="h-5 w-16" />
            <USkeleton class="h-4 w-40" />
          </div>
        </AppList>
      </template>

      <template #empty>
        <template v-if="data?.length">
          <p>所選學校在 {{ year }} 學年沒有日程。</p>
          <AppButton intent="secondary" class="mt-3" @click="picked = []">顯示所有學校</AppButton>
        </template>
        <template v-else>
          <p>{{ year }} 學年尚無招生事件。可以切換其他學年查看。</p>
          <div class="mt-3 flex flex-wrap justify-center gap-2">
            <AppButton
              v-for="option in yearOptions.filter((item) => item.value !== year)"
              :key="option.value"
              intent="secondary"
              @click="year = option.value"
            >
              {{ option.label }}
            </AppButton>
          </div>
        </template>
      </template>

      <div class="grid gap-8 lg:grid-cols-2 lg:items-start">
        <div class="min-w-0 space-y-6">
          <!-- A finished season has nothing ahead, so its dates are shown without the fold. -->
          <ScheduleList v-if="!split.ahead.length" :items="split.past" :now="now" />
          <template v-else>
            <details v-if="pastLabel">
              <summary
                :aria-label="pastLabel.full"
                class="focus-ring text-muted text-small hover:text-default w-fit cursor-pointer select-none"
              >
                {{ pastLabel.short }}
              </summary>
              <ScheduleList :items="split.past" :now="now" class="mt-4" />
            </details>
            <ScheduleList :items="split.ahead" :now="now" ahead />
          </template>
        </div>

        <!-- A month grid needs width, so narrow screens get the list alone and never load it. -->
        <ClientOnly>
          <RenderBoundary v-if="wide" label="行事曆">
            <LazyScheduleCalendar
              :key="year"
              :items="items"
              class="sticky top-[calc(var(--spacing-nav)+1.5rem)]"
            />
          </RenderBoundary>
        </ClientOnly>
      </div>
    </QueryState>
  </UContainer>
</template>
