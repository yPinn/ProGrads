# 05 — API 慣例

## 風格

- REST，資源命名用複數名詞：`/categories`、`/tracks`、`/subjects`、`/schools`、`/departments`、`/exams`、`/questions`、`/admissions`、`/schedules`、`/faculty`、`/reports`。完整端點見 Swagger（`/api/v1/docs`）。
- 非資源端點：`/health`（存活探針）、`/stats`（首頁總覽數字）、`/coverage`（內容清點，僅本機設定 `CONTENT_DIR` 時可用，否則 404）。
- 版本前綴：`/api/v1`。
- 過濾與分頁用 query，**以 slug 過濾**（非顯示名）：`?track=cs&school=ntu&year=2025&page=1&pageSize=20`。
  目前只有 `/questions`、`/questions/papers` 分頁；其餘列表資料量小，擴大後再補（見 [09-roadmap.md](09-roadmap.md)）。

## 契約：Zod 單一事實來源

- request/response schema 定義在 `packages/shared`。
- 後端 `apps/api` 用 `nestjs-zod` 由同一 schema 生成 DTO 與驗證 + Swagger。
- 前端 `apps/web` 用同一 schema 推導型別、驗證 API 回應與表單（Nuxt UI `UForm`）。

## 統一回應格式

成功：

```json
{ "data": {}, "meta": { "page": 1, "pageSize": 20, "total": 134 } }
```

錯誤：

```json
{ "error": { "code": "NOT_FOUND", "message": "question not found", "details": null } }
```

- `meta` 僅分頁端點需要。
- `error.code` 為穩定列舉（給前端判斷），`message` 供除錯，敏感資訊不外洩。前端依 `code` 顯示中文說明（`apps/web/app/utils/api-error.ts`），不直接顯示 `message`。
- 被限流時回 `429`，`code` 為 `RATE_LIMITED`。

## 存取與限流

- 目前所有端點免登入。登入延後（條件見 [06-decisions.md](06-decisions.md) D24），屆時 JWT 放 httpOnly cookie、網域設父網域（見 [06-decisions.md](06-decisions.md) D17）。
- 提醒訂閱（延後）不需登入，採 email double opt-in。
- 限流：`@nestjs/throttler` 全域每個來源 IP 每分鐘 100 次（`THROTTLE_TTL`／`THROTTLE_LIMIT` 可調），`POST /reports` 每分鐘 5 次，`/health` 不限。計數存在記憶體，只適用單一 process。Cloudflare 側規則在 dashboard 設定，不在 repo。來源 IP 的判定與對反向代理的要求見 [01-architecture.md](01-architecture.md) §部署拓樸。
- CORS：只允許 `WEB_BASE_URL`，以及選填的 `WEB_ADDITIONAL_ORIGIN`；`credentials: true` 是為日後的 cookie 預留。

## 邊界驗證

所有外部輸入（query、body、外部 API 回應、檔案內容）在 boundary 以 Zod 驗證，fail fast。

## 文件

`@nestjs/swagger` 自動產生 OpenAPI（`/api/v1/docs`，JSON 於 `/api/v1/docs-json`），供貢獻者與前端型別生成使用。
