<script setup lang="ts">
import { ref, computed, watch } from "vue";
import type { FacultyMemberWithDepartment, FacultyQuery } from "@prograds/shared";
import { useFaculty } from "~/composables/useFaculty";
import { useTracks } from "~/composables/useTracks";
import { useSchools } from "~/composables/useSchools";
import { useDepartments } from "~/composables/useDepartments";
import { toSelectItems } from "~/utils/select";

useSeoMeta({
  title: "師資陣容",
  description: "依學校或所別瀏覽研究所師資，查詢教師的研究方向、實驗室與代表論文。",
});

// Two axes onto the same roster: by school (學校→系所) or by track (所別→各校).
type Mode = "school" | "track";
const MODES: { value: Mode; label: string }[] = [
  { value: "school", label: "依學校" },
  { value: "track", label: "依所別" },
];
const mode = ref<Mode>("school");

// School → dept axis (same flow as 報名資訊). Track axis is a single 所別 select.
const school = ref<string | undefined>();
const dept = ref<string | undefined>();
const track = ref<string | undefined>();

const {
  data: schools,
  isLoading: schoolsLoading,
  isError: schoolsFailed,
  refetch: reloadSchools,
} = useSchools();
const { data: depts, isLoading: deptsLoading } = useDepartments(school);
const {
  data: tracks,
  isLoading: tracksLoading,
  isError: tracksFailed,
  refetch: reloadTracks,
} = useTracks();
const schoolItems = computed(() => toSelectItems(schools.value));
const deptItems = computed(() => toSelectItems(depts.value));
const trackItems = computed(() => toSelectItems(tracks.value));
const schoolName = computed(() => schoolItems.value.find((s) => s.value === school.value)?.label);
const deptName = computed(() => deptItems.value.find((d) => d.value === dept.value)?.label);
const trackName = computed(() => trackItems.value.find((t) => t.value === track.value)?.label);

watch(school, () => {
  dept.value = undefined;
});

// The active query depends on the mode; useFaculty stays disabled until its axis is complete.
const query = computed<FacultyQuery>(() =>
  mode.value === "track"
    ? { track: track.value ?? "" }
    : { school: school.value ?? "", dept: dept.value ?? "" },
);
const { data, isLoading, isError, error, refetch } = useFaculty(query);

// Pending until we have data or an error — covers the frame between completing an axis and
// vue-query flipping fetchStatus, where isLoading is briefly false with data still undefined and
// <QueryState> would flash empty instead of the skeleton. Mirrors admissions; always enabled here.
const pending = computed(() => isLoading.value || (!data.value && !isError.value));

// Cross-school (track) results arrive pre-sorted school → dept → seniority; fold consecutive
// rows of the same department into groups so each school/dept gets a heading.
const facultyGroups = computed(() => {
  const groups: {
    key: string;
    school: string;
    dept: string;
    members: FacultyMemberWithDepartment[];
  }[] = [];
  for (const m of data.value ?? []) {
    const last = groups.at(-1);
    if (last && last.key === m.department.id) last.members.push(m);
    else
      groups.push({
        key: m.department.id,
        school: m.department.school.name,
        dept: m.department.name,
        members: [m],
      });
  }
  return groups;
});

const prefersReducedMotion = useReducedMotion();
</script>

<template>
  <AppPage title="師資陣容" description="依學校或所別查看老師的研究方向與實驗室。">
    <AppCard class="mb-section flex flex-wrap items-end gap-control">
      <AppSegmented v-model="mode" :options="MODES" label="瀏覽方式" />

      <template v-if="mode === 'school'">
        <AppSelectMenu
          v-model="school"
          :items="schoolItems"
          :loading="schoolsLoading"
          label="學校"
          placeholder="選擇學校"
          class="w-full sm:w-56"
        />
        <AppSelectMenu
          v-model="dept"
          :items="deptItems"
          :disabled="!school"
          :loading="deptsLoading"
          label="系所"
          placeholder="選擇系所"
          class="w-full sm:w-64"
        />
      </template>

      <AppSelectMenu
        v-else
        v-model="track"
        :items="trackItems"
        :loading="tracksLoading"
        label="所別"
        placeholder="選擇所別"
        class="w-full sm:w-64"
      />
    </AppCard>

    <!-- By school: school → dept → roster. -->
    <template v-if="mode === 'school'">
      <!-- State A: no school chosen yet. -->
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

      <!-- State B: school chosen, browsing its departments. -->
      <DepartmentList
        v-else-if="!dept"
        :school-name="schoolName"
        :items="deptItems"
        :pending="deptsLoading"
        @select="dept = $event"
      />

      <!-- State C: dept chosen — the roster. -->
      <template v-else>
        <header class="mb-section">
          <SectionHeading>{{ deptName }}</SectionHeading>
          <p class="text-muted text-small">{{ schoolName }}</p>
        </header>

        <QueryState
          :pending="pending"
          :error="isError ? error : null"
          :empty="!data || data.length === 0"
          @retry="refetch"
        >
          <template #loading>
            <div class="space-y-3">
              <USkeleton v-for="n in 4" :key="n" class="h-28 w-full" />
            </div>
          </template>

          <template #empty>查無此系所的師資資料。</template>

          <p class="text-muted text-small mb-section">共 {{ data?.length ?? 0 }} 位</p>

          <ul class="grid gap-card sm:grid-cols-2">
            <li
              v-for="(m, mi) in data"
              :key="m.id"
              v-motion="motionFadeUp(mi, prefersReducedMotion)"
            >
              <FacultyMemberCard :member="m" />
            </li>
          </ul>
        </QueryState>
      </template>
    </template>

    <!-- By track: 所別 → 各校 rosters grouped by school/dept. -->
    <template v-else>
      <!-- State A: no track chosen yet. -->
      <BrowseStart
        v-if="!track"
        title="快速選擇所別"
        :items="trackItems"
        :pending="tracksLoading"
        :failed="tracksFailed"
        empty-text="目前沒有可瀏覽的所別資料。"
        @select="track = $event"
        @retry="reloadTracks()"
      />

      <template v-else>
        <header class="mb-section">
          <SectionHeading>{{ trackName }} · 各校師資</SectionHeading>
        </header>

        <QueryState
          :pending="pending"
          :error="isError ? error : null"
          :empty="!data || data.length === 0"
          @retry="refetch"
        >
          <template #loading>
            <div class="space-y-3">
              <USkeleton v-for="n in 4" :key="n" class="h-28 w-full" />
            </div>
          </template>

          <template #empty>查無此所別的師資資料。</template>

          <p class="text-muted text-small mb-section">共 {{ data?.length ?? 0 }} 位</p>

          <section
            v-for="(g, gi) in facultyGroups"
            :key="g.key"
            v-motion="motionFadeUp(gi, prefersReducedMotion)"
            class="mb-section"
          >
            <header class="mb-3">
              <SectionHeading as="h3">{{ g.school }}</SectionHeading>
              <p class="text-muted text-small">{{ g.dept }} · {{ g.members.length }} 位</p>
            </header>
            <ul class="grid gap-card sm:grid-cols-2">
              <li v-for="m in g.members" :key="m.id">
                <FacultyMemberCard :member="m" />
              </li>
            </ul>
          </section>
        </QueryState>
      </template>
    </template>
  </AppPage>
</template>
