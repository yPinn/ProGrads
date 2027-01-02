import { z } from "zod";
import { dataResponse, paginatedResponse } from "./api.js";
import { UstParameters } from "./admission-stats-content.js";
import {
  AdmissionType,
  AnswerType,
  ChoiceScoring,
  Confidence,
  LicenseStatus,
  QuestionType,
  ReviewStatus,
} from "./enums.js";
import { DepartmentSchema, SchoolSchema } from "./schools.js";
import { SubjectSchema } from "./taxonomy.js";

// Question (global shared bank) contracts. The killer query: practice one subject across
// all schools (?subject=algorithms). See docs/02-data-model.md.

// Compact exam context carried on each question (school × year × admissionType).
export const QuestionExamRefSchema = z.object({
  id: z.string(),
  year: z.number().int().describe("考試年度(西元,如 2025)"),
  admissionType: AdmissionType,
  school: SchoolSchema,
});
export type QuestionExamRef = z.infer<typeof QuestionExamRefSchema>;

export const QuestionSummarySchema = z.object({
  externalId: z.string().describe("題目對外唯一代碼"),
  number: z.string().describe("題號(如 1、2-(1))"),
  type: QuestionType,
  subjects: z.array(SubjectSchema).describe("細粒度練習標籤(供跨校單科練習)"),
  examSubject: z
    .object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      departments: z.array(DepartmentSchema).describe("考此卷的系所;共用卷為多系所"),
    })
    .describe("題目所屬卷別"),
  exam: QuestionExamRefSchema.describe("題目所屬考卷的精簡資訊"),
});
export type QuestionSummary = z.infer<typeof QuestionSummarySchema>;

// Paper-grouped view: one entry per ExamSubject with its question list, so the question
// bank can list papers and offer an in-paper question-number selector.
export const PaperQuestionRefSchema = z.object({
  externalId: z.string().describe("題目對外唯一代碼"),
  number: z.string().describe("題號"),
  type: QuestionType,
  group: z.string().nullable().describe("題組 slug(閱讀/克漏字共用篇章);非題組為 null"),
});
export type PaperQuestionRef = z.infer<typeof PaperQuestionRefSchema>;

export const PaperSummarySchema = z.object({
  examSubject: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    departments: z.array(DepartmentSchema).describe("考此卷的系所;共用卷為多系所"),
  }),
  exam: QuestionExamRefSchema.describe("考卷的精簡資訊(校×年×入學管道)"),
  subjects: z.array(SubjectSchema).describe("該卷涵蓋考科(合科卷為多科)"),
  questions: z.array(PaperQuestionRefSchema).describe("該卷題目(依題序);供題號選擇"),
});
export type PaperSummary = z.infer<typeof PaperSummarySchema>;

// Cached standard answer (Tier2), shaped by answer_type.
export const ExplanationSchema = z.object({
  standardAnswer: z.string().describe("標準答案(依 answerType 呈現)"),
  answerType: AnswerType,
  confidence: Confidence.nullable().describe("AI 解析信心度;人工驗證可能為 null"),
  reviewStatus: ReviewStatus,
  modelUsed: z.string().nullable().describe("產生此解析的模型;非 AI 生成為 null"),
});
export type Explanation = z.infer<typeof ExplanationSchema>;

export const ChoiceSchema = z.object({
  label: z.string().describe("選項標籤(如 A、B、C)"),
  contentMd: z.string().describe("選項內容(Markdown)"),
  isCorrect: z.boolean(),
});
export type Choice = z.infer<typeof ChoiceSchema>;

// Same-paper neighbour for prev/next navigation on the detail page (by question order).
export const QuestionNavRefSchema = z.object({
  externalId: z.string().describe("相鄰題目對外唯一代碼"),
  number: z.string().describe("相鄰題目題號"),
});
export type QuestionNavRef = z.infer<typeof QuestionNavRefSchema>;

export const QuestionGradingSchema = z.object({
  deduction: z.number().finite().positive().optional().describe("答錯一題或錯判一個選項的倒扣分數"),
  scoring: ChoiceScoring.optional().describe("單選、複選全對或逐選項計分，未指定時沿用整題判分"),
  ungraded: z.literal(true).optional().describe("無解析但答案有爭議或信心不足，不自動批改"),
});

export const QuestionDetailSchema = QuestionSummarySchema.extend({
  ...QuestionGradingSchema.shape,
  contentMd: z.string().describe("題目內容(Markdown)"),
  sourceUrl: z.string().nullable().describe("原始來源 URL,可能為 null"),
  licenseStatus: LicenseStatus,
  choices: z.array(ChoiceSchema).describe("選項清單;非選擇題為空陣列"),
  // examSubject detail includes its combined-subject composition + departments that sat it.
  examSubject: z
    .object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      subjects: z.array(SubjectSchema).describe("該卷涵蓋的考科;合科卷為多科"),
      departments: z.array(DepartmentSchema).describe("考此卷的系所;共用卷為多系所"),
    })
    .describe("題目所屬卷別(含合科卷組成與採用系所)"),
  explanation: ExplanationSchema.nullable().describe("快取的標準解析;尚未產生為 null"),
  // Question group (reading / cloze): questions sharing a passage carry the same group slug; the
  // passage is stored on the group's lead question.
  group: z.string().nullable().describe("題組 slug;非題組為 null"),
  groupPassageMd: z
    .string()
    .nullable()
    .describe("題組共用篇章(Markdown,取自題組首題);非題組為 null"),
  // Same-paper prev/next (by question order): the first question has no prev, the last has no next.
  prev: QuestionNavRefSchema.nullable().describe("同卷前一題;本卷首題為 null"),
  next: QuestionNavRefSchema.nullable().describe("同卷後一題;本卷末題為 null"),
});
export type QuestionDetail = z.infer<typeof QuestionDetailSchema>;

// Whole-paper test mode (整卷測驗): every full question of one paper (ExamSubject) for the timed
// mock-exam page. Answers (choice.isCorrect) and explanation ride along and are hidden client-side
// until the user submits (交卷) — a study tool, not a proctored exam, so one-shot delivery is fine.
export const PaperTestQuestionSchema = z.object({
  ...QuestionGradingSchema.shape,
  externalId: z.string().describe("題目對外唯一代碼"),
  number: z.string().describe("題號"),
  type: QuestionType,
  subjects: z.array(SubjectSchema).describe("細粒度考科標籤"),
  contentMd: z.string().describe("題目內容(Markdown)"),
  points: z.number().nullable().describe("該題配分，任一題為 null 時整卷只統計答對題數"),
  choices: z.array(ChoiceSchema).describe("選項(含正解標記;前端作答前隱藏);非選擇題為空陣列"),
  explanation: ExplanationSchema.nullable().describe("標準解析;尚未產生為 null"),
  group: z.string().nullable().describe("題組 slug(閱讀/克漏字共用篇章);非題組為 null"),
  groupPassageMd: z
    .string()
    .nullable()
    .describe("題組共用篇章(Markdown,取自題組首題);非題組為 null"),
});
export type PaperTestQuestion = z.infer<typeof PaperTestQuestionSchema>;

export const PaperStandingSchema = z.object({
  group: z.string(),
  admissionCode: z.string(),
  paperCode: z.string(),
  parameters: UstParameters,
  regular: z.number().optional(),
  waitlist: z.number().optional(),
  sourceUrl: z.string().url(),
  parametersUrl: z.string().url(),
});
export type PaperStanding = z.infer<typeof PaperStandingSchema>;

export const WrittenTotalSchema = z.object({
  dept: z.string().min(1),
  admissionCode: z.string().min(1),
  name: z.string().min(1),
  regular: z.number().finite().positive(),
  sourceUrl: z.string().url().startsWith("https://"),
  prospectusUrl: z.string().url().startsWith("https://"),
  papers: z
    .array(
      z.object({
        slug: z.string().min(1),
        id: z.string().min(1),
        name: z.string().min(1),
        factor: z.number().finite().positive(),
        total: z.number().finite().positive(),
      }),
    )
    .length(4),
});
export type WrittenTotal = z.infer<typeof WrittenTotalSchema>;

export const PaperTestSchema = z.object({
  writtenTotal: WrittenTotalSchema.optional(),
  standings: z.array(PaperStandingSchema).optional(),
  examSubject: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    subjects: z.array(SubjectSchema).describe("該卷涵蓋考科(合科卷為多科)"),
    departments: z.array(DepartmentSchema).describe("考此卷的系所"),
  }),
  exam: QuestionExamRefSchema.describe("考卷的精簡資訊(校×年×入學管道)"),
  // Defaults to null so the web app also accepts an API release that predates this field.
  sourceUrl: z.string().nullable().default(null).describe("官方試題來源 URL;未知為 null"),
  durationMinutes: z
    .number()
    .int()
    .positive()
    .nullable()
    .describe("整卷作答限制時間(分鐘,來自官方節次時間表);未知為 null,前端退回計時上數"),
  questions: z.array(PaperTestQuestionSchema).describe("整卷題目(依題序)"),
});
export type PaperTest = z.infer<typeof PaperTestSchema>;

// GET /questions?subject=&track=&school=&year=&type=&page=&pageSize=
export const QuestionQuerySchema = z.object({
  subject: z.string().min(1).optional().describe("以考科 slug 過濾(跨校單科練習)"),
  track: z.string().min(1).optional().describe("以所別 slug 過濾"),
  school: z.string().min(1).optional().describe("以學校 slug 過濾"),
  year: z.coerce.number().int().optional().describe("以考試年度過濾"),
  type: QuestionType.optional(),
  page: z.coerce.number().int().positive().default(1).describe("頁碼(自 1 起,預設 1)"),
  pageSize: z.coerce
    .number()
    .int()
    .positive()
    .max(100)
    .default(20)
    .describe("每頁筆數(上限 100,預設 20)"),
});
export type QuestionQuery = z.infer<typeof QuestionQuerySchema>;

// Filter facets for the question-bank dropdowns: only values that actually have questions, so
// the subject/school/year selects don't offer dead options. See questions list page.
export const SubjectFacetSchema = SubjectSchema.extend({
  paperCount: z.number().int().describe("該考科出現的考卷份數(校×年×卷)"),
});
export type SubjectFacet = z.infer<typeof SubjectFacetSchema>;

export const QuestionFacetsSchema = z.object({
  subjects: z.array(SubjectFacetSchema).describe("有考卷的考科 + 份數(份數多者在前)"),
  schools: z.array(SchoolSchema).describe("有題目的學校(沿用 server 排序)"),
  years: z.array(z.number().int()).describe("有題目的考試年度(新到舊)"),
});
export type QuestionFacets = z.infer<typeof QuestionFacetsSchema>;

// GET /questions/trends?subject=&school=&top= — 歷年趨勢(單校×年;跨校比較留待 v2)。
export const TrendQuerySchema = z.object({
  subject: z.string().min(1).describe("考科 slug(必填;跨校聚合的單位,如 algo)"),
  school: z.string().min(1).optional().describe("以學校 slug 選校;省略則預設年份最深的校"),
  top: z.coerce.number().int().positive().max(100).default(30).describe("考點×年最多列出幾個考點"),
});
export type TrendQuery = z.infer<typeof TrendQuerySchema>;

// 該考科在各校的年份深度,供學校下拉與預設校選擇(年份數越多,趨勢線越站得住)。
export const TrendSchoolSchema = SchoolSchema.extend({
  years: z.number().int().describe("該校此考科出現的相異年份數"),
});
export type TrendSchool = z.infer<typeof TrendSchoolSchema>;

// 一個 pivot 列(題型或考點),cells 依 Trend.years 的順序對齊。
export const TrendRowSchema = z.object({
  key: z.string().describe("列標籤(題型代碼或考點文字)"),
  cells: z.array(z.number().int()).describe("逐年計數,索引對齊 Trend.years"),
  total: z.number().int().describe("Σ 全部年份"),
  trend: z.enum(["up", "down", "flat"]).describe("首年 vs 末年比較"),
});
export type TrendRow = z.infer<typeof TrendRowSchema>;

export const TrendSchema = z.object({
  subject: SubjectSchema,
  schools: z.array(TrendSchoolSchema).describe("該考科出現過的所有學校(含年份深度)"),
  selectedSchool: SchoolSchema.describe("目前呈現的學校(請求指定或伺服器預設)"),
  years: z.array(z.number().int()).describe("selectedSchool 底下的相異年份,升冪"),
  byType: z.array(TrendRowSchema).describe("題型 × 年"),
  byPoint: z.array(TrendRowSchema).describe("考點 × 年(依 total 降冪,取前 top 個)"),
});
export type Trend = z.infer<typeof TrendSchema>;

// Response envelopes.
export const QuestionsResponseSchema = paginatedResponse(QuestionSummarySchema);
export const PapersResponseSchema = paginatedResponse(PaperSummarySchema);
export const QuestionResponseSchema = dataResponse(QuestionDetailSchema);
export const QuestionFacetsResponseSchema = dataResponse(QuestionFacetsSchema);
export const PaperTestResponseSchema = dataResponse(PaperTestSchema);
export const TrendResponseSchema = dataResponse(TrendSchema);
