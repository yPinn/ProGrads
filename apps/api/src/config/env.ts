import { z } from "zod";

// Validated at startup (fail fast). See app.module.ts ConfigModule.
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8088),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z.string().min(1),
  WEB_BASE_URL: z.string().url(),
  WEB_ADDITIONAL_ORIGIN: z.union([z.string().url(), z.literal("")]).optional(),
  // Shared with the web server so that page renders count against the visitor; see visitor-ip.ts.
  WEB_SERVER_KEY: z.union([z.string().min(32), z.literal("")]).optional(),
  // Absolute path to a checked-out ProGrads-content; gates the dev-only /coverage endpoint
  // (see app.module.ts). Unset in every deployment — the content repo never ships there.
  CONTENT_DIR: z.string().optional(),
  // Global rate-limit window (ms) and request cap per window; see app.module.ts ThrottlerModule.
  THROTTLE_TTL: z.coerce.number().int().positive().default(60_000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(100),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return envSchema.parse(config);
}
