import { PapersResponseSchema } from "@prograds/shared";

// Question and paper pages exist only in the database, so the sitemap module cannot find them.
export default defineSitemapEventHandler(async () => {
  const { apiBaseUrl } = useRuntimeConfig().public;
  const pageSize = 100;
  const urls: { loc: string }[] = [];
  for (let page = 1, total = 1; (page - 1) * pageSize < total; page++) {
    const body = PapersResponseSchema.parse(
      await $fetch(`${apiBaseUrl}/questions/papers`, { query: { page, pageSize } }),
    );
    total = body.meta.total;
    for (const { examSubject, questions } of body.data) {
      urls.push({ loc: `/questions/paper/${examSubject.id}` });
      for (const q of questions) urls.push({ loc: `/questions/${q.externalId}` });
    }
  }
  return urls;
});
