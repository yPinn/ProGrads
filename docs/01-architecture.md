# 01 — 系統架構與技術配套

## 取捨原則

SEO 是命脈、非營利要省成本、開源要好協作、AI 內容工廠與線上服務分離。

## 部署拓樸

前端在 Cloudflare Pages，API 與資料庫在自有 server。Cloudflare 邊緣連不到 server 上的資料庫，所以前端一律透過 API 取資料。

| 部分   | 位置                                                           | 更新方式                                                             |
| ------ | -------------------------------------------------------------- | -------------------------------------------------------------------- |
| 前端   | Cloudflare Pages（`nitro preset: cloudflare-pages`）           | push `main` → CI 通過後自動上線正式站                                |
| API    | 自有 server，Docker Compose（`deploy/compose.prod.yaml`）      | Release 流程在主機上執行，見 [deploy/README.md](../deploy/README.md) |
| 資料庫 | 同一份 Compose 內的 PostgreSQL 17，不對外開 port               | `db:deploy` 套用 migration                                           |
| 內容   | 私有 repo，經 `content-sync` 寫入資料庫（見 [03][03-content]） | 同一個 Release 流程，同步前先備份並演練                              |

- **前端建置閘門**：Pages 由 Git 觸發建置，`tools/wait-for-pages-ci.mjs` 會等同一個 commit 的 CI 成功才放行，並確認它仍是 `main` 的最新 commit。
- **API 容器**只綁 `127.0.0.1`，由主機上的 Cloudflare Tunnel 對外。`PROGRADS_DB_PASSWORD` 必填，其餘變數與預設值見 `deploy/compose.prod.yaml`。
- **訪客 IP**：API 只信任來自 loopback 與私有網段的 `X-Forwarded-For`，取最右邊的公開 IP 作為限流依據。Tunnel 傳來的最後一個公開 IP 就是訪客；若改用 nginx 之類的代理，要先用 `CF-Connecting-IP` 還原訪客 IP，否則取到的會是 Cloudflare 節點的 IP。
- **前端伺服器的請求**：SSR 呼叫 API 時，來源是所有 Cloudflare Worker 共用的 IP。前端會附上訪客 IP 與一組只有它和 API 知道的密鑰，API 驗證相符才改用該 IP 計算限流。不可直接放行共用 IP，因為任何人的 Worker 都用它。任一邊沒設密鑰時，所有訪客的 SSR 請求共用同一份額度；設定方式見 [deploy/README.md](../deploy/README.md)。
- **CORS** 只允許 `WEB_BASE_URL`；換網域期間可用 `WEB_ADDITIONAL_ORIGIN` 多允許一個來源。

分支與環境策略見 [06-decisions.md](06-decisions.md) D11、D12。

## 渲染策略

| 頁面                                                     | 方式                                           |
| -------------------------------------------------------- | ---------------------------------------------- |
| `/`、`/legal/dmca`                                       | 建置時 prerender                               |
| `/questions/**`、`/admissions`、`/faculty`、`/schedules` | 每次請求 SSR，所需的 API 回應由邊緣快取 1 小時 |
| `/styleguide`、`/coverage`                               | 僅開發環境可用，正式站回 404                   |

內容頁用 `useApiQuery` 在 server 端預取，結果隨頁面傳給瀏覽器續用，所以 HTML 直接帶內容。內容更新後不必重新建置前端，等快取過期（最長約 1 小時）即反映。Cloudflare 不快取 Pages worker 產生的 HTML，所以快取設在 worker 對 API 的請求上（`apps/web/app/utils/edge-cached-fetch.ts`），只存成功的回應。理由見 [06-decisions.md](06-decisions.md) D4。

API 取不到資料時，頁面照常顯示錯誤與重試按鈕，但 HTTP 狀態回 503，讓搜尋引擎稍後再抓。題目或考卷不存在則回 404。

`/sitemap.xml` 也在請求時產生：題目頁與整卷頁的網址取自 API（`apps/web/server/api/__sitemap__/urls.ts`），其餘頁面由模組自動列出。

## 後端架構（NestJS）

NestJS + Fastify adapter，每個 domain 一個 module，Repository 存取資料、controller 保持薄。選型理由見 [06-decisions.md](06-decisions.md) D5。

```text
apps/api/src/
├─ main.ts          啟動（Fastify、helmet、global prefix、ZodValidationPipe、exception filter、swagger）
├─ app.module.ts    根 module（含全域限流）
├─ config/          env 驗證（Zod，啟動即 fail fast）
├─ common/          跨切面：統一錯誤信封等
├─ prisma/          全域 PrismaModule/Service（pg driver adapter）
├─ health/          存活探針
└─ modules/         taxonomy、schools、exams、questions、admissions、faculty、stats、reports、content-coverage
   └─ taxonomy/     一個 domain 一個資料夾，內部平鋪
      ├─ taxonomy.module.ts
      ├─ {categories,tracks,subjects}.controller.ts   一個 controller 對一個資源
      ├─ taxonomy.service.ts                          domain 邏輯（映射、NotFound）
      ├─ taxonomy.repository.ts                       Prisma 存取，無邏輯
      └─ dto/                                         createZodDto(shared schema) → 驗證 + Swagger
```

1. **資料夾按 domain 分，不按技術層分**。會成長的是 domain，技術層恆為三層；分層只體現在 class 與檔名後綴，不開 `controllers/`、`services/`。
2. **先平鋪，單一 module 真的變大才在該 module 內拆子資料夾**。
3. **DI 只負責接線**，service 寫純邏輯，方便測試與搬移。

檔名：`<resource 複數>.controller.ts`、`<domain>.{module,service,repository}.ts`、`dto/<domain>-response.dto.ts`、`dto/<resource 單數>-query.dto.ts`。

效能不足時依序處理（以 profiling 為準，不預先做）：熱路徑改 raw handler → 極端熱點拆獨立服務。

## TypeScript

全棧 strict，理由見 [06-decisions.md](06-decisions.md) D7。`apps/api` 有自己的 tsconfig：開 `experimentalDecorators`／`emitDecoratorMetadata`（Nest 的 DI 需要），並關閉根設定的 `verbatimModuleSyntax`。其餘套件沿用根 `tsconfig.base.json`。

## 技術配套

版本以各 `package.json` 為準。「規劃」欄皆未安裝，時機見 [09-roadmap.md][09-roadmap]。

| 範圍       | 使用中                                                                                                                                                    | 規劃                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Monorepo   | pnpm workspaces、Turborepo                                                                                                                                | —                                                             |
| 前端       | Nuxt 4、Nuxt UI 4、Tailwind 4、TanStack Query、`UForm` + Zod、Nuxt MDC + KaTeX + Shiki、Schedule-X、`@nuxtjs/seo`、`@nuxtjs/i18n`                         | 圖表                                                          |
| 後端       | NestJS 11（Fastify）、`@nestjs/config`、`nestjs-zod`、`@nestjs/swagger`、`@nestjs/throttler`（in-memory，限單一 process）、nestjs-pino、`@fastify/helmet` | 登入（D17）、Redis 快取、BullMQ、`@nestjs/schedule`           |
| 資料庫     | PostgreSQL 17、Prisma 7                                                                                                                                   | pgvector                                                      |
| AI 與通知  | 離線解答為人工流程，不呼叫 API（見 [04-ai-pipeline.md](04-ai-pipeline.md)）                                                                               | Groq 線上追問、Resend email、LINE                             |
| 測試與品質 | Vitest、`@nuxt/test-utils`、ESLint、Prettier、markdownlint、Husky、commitlint                                                                             | 後端整合測試（Supertest／Testcontainers）、Playwright、Sentry |

已安裝但尚未使用：`echarts`／`vue-echarts`（等招生圖表）、Pinia（無 store）、`@nuxt/image`（無圖片元件）。

[03-content]: 03-content-pipeline.md
[09-roadmap]: 09-roadmap.md
