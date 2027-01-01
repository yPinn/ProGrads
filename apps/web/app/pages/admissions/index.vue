<script setup lang="ts">
import type { AdmissionRound, AdmissionType } from "@prograds/shared";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAdmissions } from "~/composables/useAdmissions";
import { useSchools } from "~/composables/useSchools";
import { useDepartments } from "~/composables/useDepartments";
import { useQuestionFacets } from "~/composables/useQuestionFacets";
import { useWideScreen } from "~/composables/useWideScreen";
import { ADMISSION_TYPE_LABELS } from "~/utils/admission-labels";
import { brochureUrl } from "~/utils/admission-brochure";
import { seasonLine } from "~/utils/admission-season";
import {
  admissionFigures,
  channelLine,
  choiceOptions,
  MAX_COMPARED,
  noPapersLine,
  parsePicks,
  roundsOfYear,
  scoringLine,
  yearsOf,
} from "~/utils/admission-summary";
import { papersByTiebreak } from "~/utils/papers-by-tiebreak";
import { icons } from "~/utils/icons";
import { formatDateTime } from "~/utils/format";
import { toSchoolItems, toSelectItems } from "~/utils/select";

// The choices live in the URL, so a department or a comparison can be shared, bookmarked and
// reached with the back button: school, dept, view=side and cmp=school.dept,school.dept.
const route = useRoute();
const router = useRouter();
const param = (key: string) => {
  const value = route.query[key];
  return typeof value === "string" && value ? value : undefined;
};
const withParams = (params: Record<string, string | undefined>) => ({
  query: { ...route.query, ...params },
});

const school = computed({
  get: () => param("school"),
  set: (s) => void router.push(withParams({ school: s, dept: undefined })),
});
// A department means nothing without its school, so a link missing the school starts at the picker.
const dept = computed({
  get: () => (school.value ? param("dept") : undefined),
  set: (d) => void router.push(withParams({ dept: d })),
});

// Comparing needs width and the department list beside it, so below 64rem one department is shown.
// The URL keeps the choice: turning a tablet to landscape brings the comparison back.
const wide = useWideScreen();

const picks = computed(() => parsePicks(route.query.cmp));
const wantsSide = computed(() => route.query.view === "side");
const side = computed(() => wantsSide.value && wide.value);
const pickId = (d: string) => `${school.value}.${d}`;
const isActive = (d: string) => (side.value ? picks.value.includes(pickId(d)) : d === dept.value);

const view = computed({
  get: () => (side.value ? "side" : "list"),
  set: (v) => {
    // Entering the comparison brings the department on screen along.
    const here = dept.value ? [pickId(dept.value)] : [];
    const cmp = v === "side" ? parsePicks([...picks.value, ...here].join(",")) : picks.value;
    void router.replace(
      withParams({
        view: v === "side" ? "side" : undefined,
        cmp: cmp.join(",") || undefined,
      }),
    );
  },
});
// The department the reader came from, when a full comparison had no room for it.
const leftOut = computed(
  () =>
    side.value &&
    !!dept.value &&
    picks.value.length >= MAX_COMPARED &&
    !picks.value.includes(pickId(dept.value)),
);
function togglePick(id: string) {
  const cmp = picks.value.includes(id) ? picks.value.filter((p) => p !== id) : [...picks.value, id];
  void router.replace(withParams({ cmp: cmp.join(",") || undefined }));
}
function choose(d: string) {
  if (side.value) togglePick(pickId(d));
  else dept.value = d;
}

// isLoading (not isPending): a disabled query is "pending" but idle — selects shouldn't spin.
const {
  data: schools,
  isLoading: schoolsLoading,
  isError: schoolsFailed,
  refetch: reloadSchools,
} = useSchools();
const { data: depts, isLoading: deptsLoading } = useDepartments(school);
const schoolItems = computed(() => toSchoolItems(schools.value, side.value ? "full" : "short"));
const deptItems = computed(() => toSelectItems(depts.value));
const schoolNames = computed(() =>
  Object.fromEntries((schools.value ?? []).map((s) => [s.slug, s.name])),
);
const selectedSchool = computed(() => schools.value?.find((s) => s.slug === school.value));
const schoolName = computed(() => selectedSchool.value?.name);
const admissionsUrl = computed(() => selectedSchool.value?.admissionsUrl);
const deptName = computed(() => deptItems.value.find((d) => d.value === dept.value)?.label);

useSeoMeta({
  title: () =>
    !side.value && schoolName.value && deptName.value
      ? `${schoolName.value} ${deptName.value} 報名資訊`
      : "報名資訊",
  description:
    "依學校與系所查詢研究所招生名額、報名與錄取人數、採計考科及占分，並查看面試方式與招生簡章。",
});

// Disabled until both school + dept are set. Returns every year, filtered here.
const query = computed(() => ({ school: school.value ?? "", dept: dept.value ?? "" }));
const { data, isLoading, isError, error, refetch } = useAdmissions(query);

// Pending until we have data or an error — covers the frame between enabling the query (dept
// picked) and vue-query flipping fetchStatus, where isLoading is briefly false with data still
// undefined and <QueryState> would flash empty instead of the skeleton.
const pending = computed(() => isLoading.value || (!data.value && !isError.value));

// One year at a time, newest first: rows of different years are not comparable.
const years = computed(() => yearsOf(data.value ?? []));
const pickedYear = ref<number>();
const year = computed({
  get: () =>
    pickedYear.value && years.value.includes(pickedYear.value) ? pickedYear.value : years.value[0],
  set: (y) => {
    pickedYear.value = y;
  },
});
const yearRows = computed(() => roundsOfYear(data.value ?? [], year.value));

// Channels present in that year, in the fixed label order. Offered only when there is a choice.
const channel = ref<AdmissionType | "all">("all");
const channels = computed(() => {
  const order = Object.keys(ADMISSION_TYPE_LABELS) as AdmissionType[];
  return order.filter((t) => yearRows.value.some((row) => row.r.admissionType === t));
});
const channelOptions = computed(() => [
  { label: "全部", value: "all" as const },
  ...channels.value.map((t) => ({ label: ADMISSION_TYPE_LABELS[t], value: t })),
]);
const rows = computed(() =>
  channel.value === "all" || !channels.value.includes(channel.value)
    ? yearRows.value
    : yearRows.value.filter((row) => row.r.admissionType === channel.value),
);
watch([school, dept], () => {
  pickedYear.value = undefined;
  channel.value = "all";
});

// Subjects that actually have question content: the others are shown without a link.
const { data: facets } = useQuestionFacets();
const practicable = computed(() => new Set((facets.value?.subjects ?? []).map((s) => s.slug)));

const details = (r: AdmissionRound) =>
  [
    { label: "採計方式", text: scoringLine(r) },
    { label: "同分參酌", text: r.tiebreak.join("、") },
    { label: "計算機", text: r.calculator === null ? "" : r.calculator ? "可使用" : "不可使用" },
    { label: "面試時間", text: r.interviewAt ? formatDateTime(r.interviewAt) : "" },
    { label: "費用與公告", text: seasonLine(r.season) },
  ].filter((d) => d.text);

const links = (r: AdmissionRound) =>
  [
    { label: "簡章 PDF", to: brochureUrl(school.value, r.admissionCode) },
    { label: "系所官網", to: /^https?:\/\//.test(r.sourceUrl ?? "") ? r.sourceUrl : null },
  ].flatMap((l) => (l.to ? [{ label: l.label, to: l.to }] : []));

const viewOptions = [
  { label: "清單", value: "list" },
  { label: "並排", value: "side" },
] as const;
const FIGURE_LABELS = ["名額", "報名人數", "錄取率"];
</script>

<template>
  <AppPage
    v-if="!dept && !side"
    title="報名資訊"
    description="選擇學校與系所，查看名額、採計方式與簡章。"
  >
    <!-- Nothing picked yet: choose a school, then a department. -->
    <template #actions>
      <AppButton intent="secondary" class="max-lg:hidden" @click="view = 'side'">
        並排對照系所
      </AppButton>
    </template>

    <AppCard class="mb-section flex flex-wrap items-center gap-control">
      <AppSelectMenu
        v-model="school"
        :items="schoolItems"
        :loading="schoolsLoading"
        label="學校"
        placeholder="選擇學校"
        class="w-full sm:w-56"
      />
      <AppLink v-if="admissionsUrl" :to="admissionsUrl" inline class="text-small select-none">
        官方招生資訊
      </AppLink>
    </AppCard>

    <BrowseStart
      v-if="!school"
      title="快速選擇學校"
      :items="schoolItems"
      :pending="schoolsLoading"
      :failed="schoolsFailed"
      empty-text="目前沒有可瀏覽的學校資料。"
      @select="school = $event"
      @retry="reloadSchools()"
    />
    <DepartmentList
      v-else
      :school-name="schoolName"
      :items="deptItems"
      :pending="deptsLoading"
      @select="dept = $event"
    />
  </AppPage>

  <UContainer v-else class="py-6 lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
    <!-- Changing school or department never leaves the page. -->
    <div
      class="mb-6 lg:sticky lg:top-[calc(var(--spacing-nav)+1.5rem)] lg:mb-0 lg:max-h-[calc(100dvh-var(--spacing-nav)-3rem)] lg:self-start lg:-m-1 lg:overflow-y-auto lg:p-1"
    >
      <AppSelectMenu
        v-model="school"
        :items="schoolItems"
        :loading="schoolsLoading"
        label="學校"
        placeholder="選擇學校"
        class="w-full"
      />
      <AppSelectMenu
        v-model="dept"
        :items="deptItems"
        :disabled="!school"
        :loading="deptsLoading"
        label="系所"
        placeholder="選擇系所"
        class="mt-2 w-full lg:hidden"
      />
      <p v-if="admissionsUrl" class="text-small mt-3 select-none">
        <AppLink :to="admissionsUrl" inline>官方招生資訊</AppLink>
      </p>
      <p v-if="side" class="text-muted text-small mt-3 select-none">
        點系所加入或移除，可換學校再加，最多 {{ MAX_COMPARED }} 個。
      </p>
      <ul class="mt-3 hidden space-y-0.5 lg:block" aria-label="系所">
        <li v-for="d in deptItems" :key="d.value">
          <button
            type="button"
            class="focus-ring text-small flex w-full items-center gap-2 rounded-card px-3 py-1.5 text-left transition-colors disabled:opacity-50"
            :class="
              isActive(d.value)
                ? 'bg-inverted font-semibold text-inverted'
                : 'text-toned hover:bg-elevated'
            "
            :disabled="side && !isActive(d.value) && picks.length >= MAX_COMPARED"
            :aria-pressed="side ? isActive(d.value) : undefined"
            :aria-current="!side && isActive(d.value) ? 'true' : undefined"
            @click="choose(d.value)"
          >
            <span class="min-w-0 flex-1">{{ d.label }}</span>
            <UIcon
              v-if="side && isActive(d.value)"
              :name="icons.correct"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
          </button>
        </li>
      </ul>
    </div>

    <div class="min-w-0">
      <div class="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 class="font-serif text-figure tracking-tight" :class="side && 'select-none'">
          {{ side ? "並排對照" : `${schoolName ?? ""} ${deptName ?? ""}` }}
        </h1>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <template v-if="!side && year">
            <AppSegmented
              v-if="channels.length > 1"
              v-model="channel"
              :options="channelOptions"
              label="招生管道"
            />
            <AppSegmented
              v-if="years.length > 1"
              v-model="year"
              :options="years.map((y) => ({ label: String(y), value: y }))"
              label="年度"
            />
            <p v-else class="text-muted text-small">{{ year }} 學年</p>
          </template>
          <AppSegmented
            v-model="view"
            :options="viewOptions"
            label="檢視方式"
            class="max-lg:hidden"
          />
        </div>
      </div>

      <template v-if="side">
        <p v-if="leftOut" role="status" class="text-small mb-3">
          對照已滿 {{ MAX_COMPARED }} 個，{{ schoolName }} {{ deptName }}
          不在表中。移除一個後，就能從左側加入。
        </p>
        <EmptyState v-if="!picks.length">從系所清單點選要對照的系所，可以跨校。</EmptyState>
        <AdmissionCompare
          v-else
          :picks="picks"
          :school-names="schoolNames"
          :practicable="practicable"
          @remove="togglePick"
        />
      </template>

      <template v-else>
        <p v-if="wantsSide" class="text-muted text-small mb-4 select-none">
          並排對照要在較寬的螢幕上看，這裡先顯示單一系所。
        </p>
        <EmptyState v-if="!dept">選擇一個系所。</EmptyState>
        <QueryState
          v-else
          :pending="pending"
          :error="isError ? error : null"
          :empty="!data || data.length === 0"
          @retry="refetch"
        >
          <template #loading>
            <div class="space-y-3">
              <USkeleton v-for="n in 3" :key="n" class="h-24 w-full" />
            </div>
          </template>

          <template #empty>查無此校系的招生資料。</template>

          <!-- One group per row; the three figures share fixed columns. -->
          <div
            class="border-accented text-muted text-small hidden grid-cols-[minmax(0,1fr)_5rem_6.5rem_7.5rem] gap-x-4 border-b pb-2 select-none md:grid"
            aria-hidden="true"
          >
            <span>組別與考科</span>
            <span v-for="label in FIGURE_LABELS" :key="label" class="text-right">{{ label }}</span>
          </div>
          <article
            v-for="row in rows"
            :key="row.id"
            class="border-default grid gap-4 border-b py-5 max-md:first-of-type:border-t md:grid-cols-[minmax(0,1fr)_5rem_6.5rem_7.5rem]"
          >
            <div class="min-w-0">
              <h2 class="text-body font-semibold">
                {{ row.name
                }}<span class="text-muted text-small ml-2 font-normal">{{
                  channelLine(row.r)
                }}</span>
              </h2>
              <ul v-if="row.r.papers.length" class="mt-2 space-y-1">
                <li
                  v-for="p in papersByTiebreak(row.r.papers, row.r.tiebreak)"
                  :key="p.name"
                  class="grid grid-cols-[9rem_minmax(0,1fr)] gap-x-3"
                >
                  <span
                    >{{ p.name
                    }}<span v-if="p.weight !== null" class="text-muted text-small ml-1.5"
                      >{{ p.weight }}%</span
                    ></span
                  >
                  <span class="flex flex-wrap gap-x-4">
                    <span v-if="choiceOptions(p)" class="text-muted text-small w-full">{{
                      choiceOptions(p)
                    }}</span>
                    <PracticeSubject
                      v-for="s in p.subjects"
                      :key="s.slug"
                      :subject="s"
                      :practicable="practicable.has(s.slug)"
                    />
                  </span>
                </li>
              </ul>
              <p v-else class="mt-2">{{ noPapersLine(row.r) }}</p>

              <div class="text-small mt-3 flex flex-wrap items-start gap-x-5 gap-y-2">
                <details v-if="details(row.r).length" class="max-w-full open:w-full">
                  <summary
                    class="focus-ring text-muted hover:text-default w-fit cursor-pointer select-none"
                  >
                    採計、同分參酌與費用
                  </summary>
                  <dl class="mt-2 space-y-1">
                    <div
                      v-for="d in details(row.r)"
                      :key="d.label"
                      class="grid grid-cols-[6rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[9rem_minmax(0,1fr)]"
                    >
                      <dt class="text-muted select-none">{{ d.label }}</dt>
                      <dd>{{ d.text }}</dd>
                    </div>
                  </dl>
                </details>
                <AppLink
                  v-for="l in links(row.r)"
                  :key="l.label"
                  :to="l.to"
                  inline
                  class="select-none"
                  >{{ l.label }}</AppLink
                >
              </div>
            </div>

            <dl class="grid grid-cols-3 gap-4 md:contents">
              <div v-for="f in admissionFigures(row.r)" :key="f.label" class="md:text-right">
                <dt class="text-muted text-small select-none md:sr-only">{{ f.label }}</dt>
                <dd><AdmissionFigureText :figure="f" /></dd>
              </div>
            </dl>
          </article>
        </QueryState>
      </template>
    </div>
  </UContainer>
</template>
