# apps/web — 前端（Nuxt）

Nuxt 4 應用，部署於 Cloudflare Pages。相關文件：[渲染策略](../../docs/01-architecture.md#渲染策略)、[設計系統](../../docs/08-design-system.md)、[視覺規格](DESIGN.md)、[產品語氣](PRODUCT.md)。

```bash
pnpm --filter @prograds/web dev       # 開發
pnpm --filter @prograds/web build     # 建置
pnpm --filter @prograds/web lint      # ESLint（@nuxt/eslint）
pnpm --filter @prograds/web typecheck # nuxt typecheck（vue-tsc）
pnpm --filter @prograds/web test      # Vitest（@nuxt/test-utils）
```

- **資料層**：`plugins/api-client.ts` 提供 `$api`（錯誤信封 → `ApiError`）；composable 經 `useApiQuery` 取資料，在 SSR 時就預取，並以 `@prograds/shared` 契約驗證回應。
- **Markdown**：題幹與解析以 `<MDC>` 渲染，不使用 Nuxt Content，所以 Cloudflare Pages 不需要 D1 binding。
- **環境變數**：`NUXT_PUBLIC_API_BASE_URL`、`NUXT_PUBLIC_SITE_URL`，本機有預設值，範本見 `.env.example`。
- **僅開發環境的頁面**：`/styleguide`（token 與元件）、`/coverage`（內容建置進度，API 需設 `CONTENT_DIR`）。
- **測試位置**：用到 Nuxt 環境的測試放 `test/nuxt/` 或 `app/` 內來源檔旁；放在 `test/` 根目錄不會被 typecheck 檢查到。
- `ogImage` 停用，分享圖為靜態 PNG。
