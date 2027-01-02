import { z } from "zod";
import { AdmissionType, ChoiceScoring, Confidence, QuestionType, ReviewStatus } from "./enums.js";

// Question file frontmatter contract (single source of truth for the content sync).
// Classification fields (track/school/department/year) are NOT here — they are derived
// from the file path. See docs/03-content-pipeline.md.

// Compliance gate: only officially-public licenses may enter the DB; `unknown` is rejected
// at the boundary (stricter than the LicenseStatus enum).
export const ContentLicenseStatus = z.enum(["national_exam", "school_official"]);
export type ContentLicenseStatus = z.infer<typeof ContentLicenseStatus>;

export const QuestionFrontmatter = z
  .object({
    question_id: z.string().min(1), // pinned upsert key; validated against the path-derived default
    exam_subject: z.string().min(1), // paper display name (ExamSubject.name)
    // Whole-paper time limit in minutes (paper-level fact; from the official 節次時間表). Optional —
    // absent papers fall back to a count-up timer. Sync lifts it to ExamSubject.metadata.durationMinutes.
    exam_minutes: z.number().int().positive().optional(),
    subjects: z.array(z.string().min(1)).min(1), // granular practice tags (question_subject), by slug
    departments: z.array(z.string().min(1)).min(1), // slugs of departments that sat this paper → ExamSubject↔Department M:N
    question_type: QuestionType,
    points: z.number().finite().positive().optional(),
    scoring: ChoiceScoring.optional(),
    deduction: z.number().finite().positive().optional(),
    source_url: z.union([z.string().url(), z.literal("")]),
    license_status: ContentLicenseStatus,
    // Legacy free-text 考點 labels — display/human-reference only, never persisted to the
    // KnowledgePoint join. Superseded by knowledge_point_slugs below.
    knowledge_points: z.array(z.string().min(1)).default([]),
    // Canonical 考點 slugs (KnowledgePoint.slug, leaf/L2 only), gated by validate-questions against
    // packages/db/prisma/seed/knowledge-points.seed.ts. Empty for any subject that has no
    // registered taxonomy yet.
    knowledge_point_slugs: z.array(z.string().min(1)).default([]),
    // Question-group slug: questions sharing one passage (reading / cloze) carry the same value
    // (e.g. passage-a / cloze-x). Only the lead stores the shared passage in ## 題組篇章.
    // The API supplies it to all group members independently of their own stems.
    group: z.string().min(1).optional(),
    // --- answer (Tier2) metadata ---
    model_used: z.string().optional(),
    confidence: Confidence.optional(),
    review_status: ReviewStatus.default("ai_generated"),
    admission_type: AdmissionType.default("exam"), // content is almost always exam admission
  })
  .refine((q) => q.scoring === undefined || q.question_type === "mc", {
    path: ["scoring"],
    message: "scoring is only valid for mc questions",
  })
  .refine(
    (q) =>
      q.deduction === undefined ||
      ((q.scoring === "single" || q.scoring === "per_option") && q.points !== undefined),
    {
      path: ["deduction"],
      message: "deduction requires single or per_option scoring and points",
    },
  );
export type QuestionFrontmatter = z.infer<typeof QuestionFrontmatter>;
