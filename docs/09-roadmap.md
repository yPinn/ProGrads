# 09 - Roadmap 與產品缺口

本文件記錄版本化的產品缺口、優先順序與延期理由。臨時工作紀錄、個人任務清單與當次審查筆記不放入
`docs/`；`docs/` 只保留會影響產品方向、協作與實作決策的內容。

## 原則

1. 先補「能讓使用者完成決策或累積信任」的功能，再做高成本互動。
2. MVP 不提前引入登入；需要身分的做題記錄、弱點分析、線上追問延到第二階段。
3. 文件中的「現況」必須可被 repo 內實作或版本化決策驗證，不引用本地 scratch notes。

## MVP 優先實踐順序

### P0：信任閉環

目標：讓 AI 解析與官方資料可被信任、可回報、可修正。

- [x] 全站清楚標示「AI 生成解析，僅供參考」（`apps/web/app/pages/questions/[externalId].vue`、`.../paper/[id].vue`）。
- [x] 顯示 `review_status`：`ai_generated` / `ai_reviewed` / `human_verified` / `flagged`（同上兩頁）。
- [x] 題目/解析頁提供錯誤回報入口，送出題目 id、錯誤類型、使用者描述（`apps/api/src/modules/reports/`、`apps/web/app/components/ErrorReportDialog.vue`）。
- [x] 補上 DMCA / 授權取下流程說明與聯絡入口（`apps/web/app/pages/legal/dmca.vue`，聯絡方式為 GitHub Issues）。

理由：這是產品護城河「AI 解題」的信任底座，成本低於線上 AI 追問，且直接降低合規與品質風險。

### P1：招生決策價值

目標：讓「該考哪間」不只是一堆資料，而是可比較的選校決策工具。

- [x] 系所/組別頁呈現招生代碼、名額、考科權重、面試/審查比例、報名費、重要日期、簡章連結（`apps/web/app/pages/admissions/index.vue`）。
- [x] 錄取比計算：有 `admitted`（實際錄取情況，尚未有資料來源）用實際錄取率，否則用名額估算並標示為估算值（`apps/web/app/utils/admit-rate.ts`，資料來自 `AdmissionRound.applicants`/`quota`，見 [03-content-pipeline.md](03-content-pipeline.md) §報名統計資料）。
- [ ] 錄取比圖表化與年份比較——目前僅年份 tab 切換純文字/表格呈現，無圖表；`echarts`/`vue-echarts` 已是 `apps/web` 依賴但尚未接線。

理由：這是題庫以外最立即的使用者價值；比趨勢儀表板需要更少資料縱深，也不需要登入。多數子項已隨 admissions 頁面迭代完成，剩下的是視覺化。

### P2：Deadline 提醒訂閱

目標：把靜態報名資訊變成會回訪的工具。

- [ ] `reminder_subscription` model + migration。
- [ ] `POST /subscriptions`，匿名 email double opt-in，不綁 `user`。
- [ ] 訂閱 scope 支援 school / department / track。
- [ ] 寄送前需要 unsubscribe token 與 confirmed/unsubscribed 狀態。

理由：符合 MVP 清單，且不必提前做 auth。它能提高回訪與實用性，但要等 schedule/admissions 資料穩定後再做。

### P3：考古題練習體驗收斂

目標：把「題庫瀏覽」推進到「真的能練」。

- [x] 題目頁穩定處理選擇題、申論/計算題、解析顯示與來源資訊。
- [x] 整卷練習計時（`useStopwatch`，有 `durationMinutes` 倒數、無則正數）、重新開始/交卷。
- [x] 主要互動狀態（loading/empty/error）由共用元件 `QueryState`/`EmptyState`/`ErrorState` 覆蓋（`pages/questions/*`）。
- [ ] 整卷練習的逐題模式——目前整卷單頁呈現所有題目；單題頁已有同卷上一題／下一題。

理由：題庫是主入口；即使做題記錄延到第二階段，匿名練習體驗也應先完整。剩下的缺口是單題導覽，非底層機制。

### P4：公開站基本防護

目標：公開前避免低成本濫用與營運風險。

- [x] CORS、helmet、統一錯誤信封已全域接線（`apps/api/src/main.ts`、`common/http-exception.filter.ts`）。
- [x] `@nestjs/throttler` 全域限流，`POST /reports` 另有更嚴格的上限。
- [x] 設定 Fastify `trustProxy`，限流依訪客 IP 計算。API 需手動重新部署才生效；上線後要確認 server 上的代理有正確傳遞訪客 IP，見 [01-architecture.md](01-architecture.md) §部署拓樸。
- [ ] Cloudflare 側限流規則（於 dashboard 手動設定，不在 repo）。

原則（持續適用，非單次任務）：公開內容端點維持免登入；高成本功能一律 gated 或延後。

理由：AI 追問、訂閱與公開 API 都會提高濫用面；限流應早於線上 AI 與通知。

## 明確延後

- **線上 AI 追問**：需 auth 或 BYOK、rate limit、成本控制與 grounding 防線；不應早於信任閉環與限流。
- **做題記錄 / 弱點分析**：依 [06-decisions.md](06-decisions.md) D17 延至第二階段，先做 OAuth-only。
- **眾包解題、落點估算、社群**：第三階段；需要身分、審核與治理機制。

## 考科趨勢

把歷屆考題的題型與考點沿年份展開，是題庫之外的第二個差異點（補習班給口耳方向，我們給矩陣）。

| 階段                                                             | 狀態                                       |
| ---------------------------------------------------------------- | ------------------------------------------ |
| 離線報表 `report-trends`，用來決定補題順序                       | 完成                                       |
| 考點受控詞彙表（`seed/knowledge-points.seed.ts`）                | `ds`、`algo`、`english` 完成，其餘科目待建 |
| 考點入庫，驗證時檢查 slug                                        | 完成                                       |
| 趨勢頁 `/questions/trends`：單一考科 × 單一學校的題型、考點 × 年 | 已上線；不足 3 年時提示資料不足            |
| 跨校比較、佔卷比                                                 | 未做                                       |

**已知限制**：矩陣顯示的是**原始題數**，題數多的年份看起來會比較重。改用佔卷比時，需在頁面說明一題多考點如何計算。

**擴充時的前提**：

- 考點標註綁定生成解答的模型版本；換模型重生解答時需整批重標。
- 跨校的 paper slug 相同不代表考科範圍一致，跨校比較前需要一層考科對映。
- 只收錄部分年份會讓趨勢失真；文案維持描述性，不做預測。

**優先順序**：先補同校同科的多年份題目，這同時充實題庫與趨勢。

## 技術與文件缺口

- **內容同步未自動化**：驗證已由 CI 執行，但寫入正式資料庫仍需手動。
- **API 沒有自動部署與 staging**（見 [06-decisions.md](06-decisions.md) D12）。
- **四張停用資料表**待 drop migration（見 [02-data-model.md](02-data-model.md)）。
- **未使用的前端依賴**：`echarts`／`vue-echarts` 隨 P1 圖表啟用，若延期則移除；Pinia 與 `@nuxt/image` 可直接評估移除。
- **列表分頁**：`/exams`、`/departments`、`/schedules`、`/faculty` 於資料量擴大時補齊。
- **測試**：後端整合測試、E2E、Sentry 尚未建立。網站已公開，應優先覆蓋關鍵流程。
- **待升級的主版本**：
  - Zod 4：共用契約的遷移，見 [06-decisions.md](06-decisions.md) D13。現用的 3.x 有一項高風險通報只在 4.x 修正。
  - NestJS 12：`@nestjs/*` 需一起升；`nestjs-pino` 5、`nestjs-zod` 已支援。
  - TypeScript 7：等 `typescript-eslint` 支援（目前限 6.1 以下）。
  - Vite 8、Vitest 5、Prisma 8：互相獨立，逐項評估。
- **Prettier 固定在 3.9.6**：之後的版本會在部分數學式的 `_` 前加反斜線，弄壞內容 repo 的公式。升級前先確認 `pnpm content:check` 通過。
