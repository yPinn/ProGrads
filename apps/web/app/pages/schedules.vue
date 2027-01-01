<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import type { AdmissionScheduleItem } from "@prograds/shared";
import ScheduleCalendarSkeleton from "~/components/ScheduleCalendarSkeleton.vue";
import type { CalendarDay } from "~/utils/schedule-calendar";
import { dayKey } from "~/utils/format";
import { useRoute, useRouter } from "vue-router";
import { useSchedules } from "~/composables/useSchedules";
import { useSchools } from "~/composables/useSchools";
import { useWideScreen } from "~/composables/useWideScreen";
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
const today = computed(() => dayKey(now.value));
let timer: ReturnType<typeof setTimeout>;
function syncClock() {
  clearTimeout(timer);
  now.value = Date.now();
  const midnight = Date.parse(`${today.value}T00:00:00+08:00`);
  timer = setTimeout(syncClock, midnight + 86_400_000 - now.value);
}
const mounted = ref(false);
onMounted(() => {
  mounted.value = true;
  syncClock();
  document.addEventListener("visibilitychange", syncClock);
});
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener("visibilitychange", syncClock);
});
const split = computed(() => splitByToday(items.value, now.value));

const wide = useWideScreen();
const desktop = computed(() => mounted.value && wide.value);
const MonthGrid = defineAsyncComponent({
  loader: () => import("~/components/ScheduleCalendar.vue"),
  loadingComponent: ScheduleCalendarSkeleton,
  delay: 0,
});
const calendar = useTemplateRef<{ focusDate: (key: string) => void }>("calendar");
const list = useTemplateRef<HTMLElement>("list");
const past = useTemplateRef<HTMLDetailsElement>("past");
const names = computed(
  () =>
    new Map(
      (schools.value ?? []).flatMap((school) =>
        school.shortName ? [[school.slug, school.shortName] as const] : [],
      ),
    ),
);
const highlight = shallowRef<AdmissionScheduleItem[]>([]);
const preview = shallowRef<AdmissionScheduleItem[]>([]);
watch([items, desktop], () => {
  highlight.value = preview.value = [];
});
const listProps = computed(() => ({
  now: now.value,
  desktop: desktop.value,
  highlight: highlight.value,
  onPreview: (items: AdmissionScheduleItem[]) => {
    preview.value = items;
  },
  onLocate: (key: string) => calendar.value?.focusDate(key),
}));

function locate(day: CalendarDay) {
  // Ongoing events have a list row only on their start date, possibly in another month.
  const target = day.items.find((item) => dayKey(item.at) === day.key) ?? day.items[0];
  if (!target) return;
  if (past.value && split.value.past.includes(target)) past.value.open = true;
  const section = split.value.past.includes(target) && past.value ? past.value : list.value;
  section
    ?.querySelector<HTMLElement>(`[data-start="${dayKey(target.at)}"]`)
    ?.scrollIntoView({ block: "center" });
}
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
          placeholder="全部學校"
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
        <div class="schedule-layout">
          <AppList as="div">
            <div v-for="n in 6" :key="n" class="flex items-center gap-4 px-5 py-4">
              <USkeleton class="h-7 w-14 shrink-0" />
              <USkeleton class="h-5 w-16" />
              <USkeleton class="h-4 w-40" />
            </div>
          </AppList>
          <ScheduleCalendarSkeleton />
        </div>
      </template>

      <template #empty>
        <template v-if="data?.length">
          <p>所選學校在 {{ year }} 學年沒有日程。</p>
          <AppButton intent="secondary" class="mt-3" @click="picked = []">顯示全部學校</AppButton>
        </template>
        <template v-else>
          <p>{{ year }} 學年還沒有日程。</p>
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

      <div class="schedule-layout">
        <div ref="list" class="min-w-0 space-y-6">
          <!-- A finished season has nothing ahead, so its dates are shown without the fold. -->
          <ScheduleList v-if="!split.ahead.length" :items="split.past" v-bind="listProps" />
          <template v-else>
            <details v-if="split.past.length" ref="past">
              <summary
                class="focus-ring text-muted text-small hover:text-default w-fit cursor-pointer select-none"
              >
                已過去 {{ split.past.length }} 筆
              </summary>
              <ScheduleList :items="split.past" v-bind="listProps" class="mt-4" />
            </details>
            <ScheduleList :items="split.ahead" v-bind="listProps" ahead />
          </template>
        </div>

        <!-- A month grid needs width, so narrow screens get the list alone and never load it. -->
        <RenderBoundary v-if="desktop" label="月曆">
          <MonthGrid
            ref="calendar"
            :key="year"
            :items="items"
            :today="today"
            :names="names"
            :preview="preview"
            class="sticky top-[calc(var(--spacing-nav)+1.5rem)]"
            @highlight="highlight = $event"
            @locate="locate"
          />
        </RenderBoundary>
        <ScheduleCalendarSkeleton v-else-if="!mounted" />
      </div>
    </QueryState>
  </UContainer>
</template>

<style scoped>
.schedule-layout {
  display: grid;
  align-items: start;
  gap: clamp(1rem, 8vw - 4rem, 2rem);
}
@media (min-width: 64rem) {
  .schedule-layout {
    grid-template-columns: minmax(0, 1fr) minmax(32rem, 1fr);
  }
}
</style>
