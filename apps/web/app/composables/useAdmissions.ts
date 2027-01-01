import { AdmissionsResponseSchema, type AdmissionQuery } from "@prograds/shared";
import { computed, toValue, type MaybeRefOrGetter } from "vue";

// GET /admissions?school=&dept=&year= — admission groups with per-year rounds (quota,
// applicants/admitted, papers, methods). Response is validated at the boundary (docs/05).
// Shared with useAdmissionCompare, so both read and fill the same cache entry.
export function admissionsQuery(api: ReturnType<typeof useNuxtApp>["$api"], query: AdmissionQuery) {
  return {
    queryKey: ["admissions", query] as const,
    queryFn: async () => AdmissionsResponseSchema.parse(await api("/admissions", { query })).data,
  };
}

// school+dept are required, so the query stays disabled until both are present.
export function useAdmissions(query: MaybeRefOrGetter<AdmissionQuery>) {
  const { $api } = useNuxtApp();
  return useApiQuery({
    queryKey: computed(() => admissionsQuery($api, toValue(query)).queryKey),
    enabled: computed(() => {
      const q = toValue(query);
      return !!q.school && !!q.dept;
    }),
    queryFn: () => admissionsQuery($api, toValue(query)).queryFn(),
  });
}
