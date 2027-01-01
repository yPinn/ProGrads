# apps/api — 後端（NestJS）

NestJS 11（**Fastify adapter**、**ESM**），跑在自有 server，與 PostgreSQL 同機。
Feature-module-per-domain、Repository + 薄 controller。架構見
[docs/01-architecture.md](../../docs/01-architecture.md)，API 慣例見
[docs/05-api-conventions.md](../../docs/05-api-conventions.md)。

```bash
pnpm --filter @prograds/api build     # nest build (tsc, ESM)
pnpm --filter @prograds/api dev       # nest start --watch
pnpm --filter @prograds/api start     # node dist/main.js
pnpm --filter @prograds/api lint      # ESLint（自帶 config：共用 base + Nest 覆寫）
pnpm --filter @prograds/api typecheck # tsc --noEmit
pnpm --filter @prograds/api test      # Vitest
```

> 工具鏈一律可從 root 單一入口跑（`pnpm lint` / `typecheck` / `test`，turbo fan-out）；上面 filter 形式僅供針對性除錯。

- ESM + tsc（NodeNext）以正確發出 decorator metadata（DI 所需）；相對 import 帶 `.js`。
- 預設埠 **8088**；全域 prefix **`/api/v1`**；Swagger UI 於 `/api/v1/docs`。
- 環境變數在啟動時以 Zod 驗證，清單與預設值見 `src/config/env.ts`；必填只有 `DATABASE_URL`、`WEB_BASE_URL`。
- 模組：`taxonomy`、`schools`、`exams`、`questions`、`admissions`、`faculty`、`stats`、`reports`、`content-coverage`（僅本機）。DTO 由 `@prograds/shared` 的 Zod 契約生成。
