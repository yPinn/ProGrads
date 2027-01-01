import { QuestionFacetsResponseSchema } from "@prograds/shared";

// GET /questions/facets — subjects/schools/years that actually have questions (subjects with counts).
// Powers the question-bank filter dropdowns so they never offer empty options. Near-static, but the
// home page carries a copy from build time, so an old one is refreshed on arrival.
export function useQuestionFacets() {
  const { $api } = useNuxtApp();
  return useApiQuery({
    queryKey: ["question-facets"] as const,
    queryFn: async () => QuestionFacetsResponseSchema.parse(await $api("/questions/facets")).data,
    staleTime: 1000 * 60 * 10,
  });
}
