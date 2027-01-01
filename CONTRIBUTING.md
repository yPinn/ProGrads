# 貢獻指南

歡迎貢獻！本專案為非營利學習用途，請先讀 [docs/](docs/)。環境需求、常用指令、分支與 commit/PR 規範以本檔為準。

## 環境與初始化

需求：Node ≥22（建議 24 LTS，見 `.nvmrc`）、pnpm 11（`corepack enable pnpm`，版本由 `packageManager` 鎖定）、Docker（本機 PostgreSQL）。

```bash
corepack enable
corepack prepare pnpm@11.9.0 --activate # 對齊 packageManager
pnpm install                               # 完成後 Husky hooks 會自動安裝
pnpm build                                # 產生 Prisma client 與共用套件，seed 與 sync 需要
docker compose up -d postgres             # 本機 Postgres（host 5433，僅綁 localhost）
cp packages/db/.env.example packages/db/.env   # 設 DATABASE_URL
cp apps/api/.env.example apps/api/.env         # 本機預設值可直接使用
cp tools/content-sync/.env.example tools/content-sync/.env  # 有私有 content repo 權限才需設 CONTENT_DIR
pnpm env:check                            # 確認上面的 .env 齊全且彼此一致
pnpm db:refresh                           # 建表、灌參照資料、同步內容（沒設 CONTENT_DIR 會略過內容）
pnpm dev                                  # 前端 http://localhost:3000、API http://localhost:8088/api/v1（docs 於 /api/v1/docs）
```

## 常用指令

根目錄 `pnpm <script>`，依使用情境分區。

### 日常開發

| 指令             | 用途                                 |
| ---------------- | ------------------------------------ |
| `pnpm dev`       | 先建置共用套件，再並行啟動前端與 API |
| `pnpm build`     | 建置全部 app                         |
| `pnpm typecheck` | 全 workspace 型別檢查                |
| `pnpm test`      | 全 workspace 測試                    |

### 程式碼品質

提交前跑 `pnpm check`，要自動修正用 `pnpm fix`；其餘是它們的組成步驟。

| 指令                | 用途                                                       |
| ------------------- | ---------------------------------------------------------- |
| `pnpm check`        | 提交前檢查：`format:check` + `lint` + `typecheck` + `test` |
| `pnpm fix`          | 一鍵 `lint:fix` + `format`                                 |
| `pnpm lint`         | eslint + markdownlint + 各 workspace lint（唯讀檢查）      |
| `pnpm lint:fix`     | eslint + markdownlint + 各 workspace 自動修復              |
| `pnpm format`       | prettier 寫入整個 repo                                     |
| `pnpm format:check` | prettier 唯讀檢查                                          |

### 內容資料

內容驗證流程見 [EXTRACTION.md](tools/content-sync/EXTRACTION.md) §驗證閘門。

| 指令                 | 用途                                                       |
| -------------------- | ---------------------------------------------------------- |
| `pnpm sync`          | content → DB 同步（題目/招生/報名統計/師資；需先 seed）    |
| `pnpm sync:prune`    | 同步並刪除已從 content repo 移除且帶 `sourcePath` 的資料   |
| `pnpm db:refresh`    | 一鍵 `migrate deploy → seed → sync`，不會清空既有資料      |
| `pnpm content:check` | 檢查 `../ProGrads-content` 的排版與全部內容契約（免 DB）   |
| `pnpm content:fix`   | 對 `../ProGrads-content` 跑 prettier + markdownlint 並寫入 |

### 本機環境

| 指令             | 用途                                                                       |
| ---------------- | -------------------------------------------------------------------------- |
| `pnpm env:check` | 比對各 `.env` 與 `.env.example`：缺少、過期、互相不一致；只印變數名稱      |
| `pnpm clean`     | 刪除建置產物與快取；不動 `.env`、`node_modules`、資料庫。先停掉 dev server |
| `pnpm purge`     | pnpm 內建：刪除所有 `node_modules`，之後要重跑 `pnpm install`              |

`.env.example` 的規則：沒註解的變數必填，註解掉的選填。新增或移除環境變數時要同步更新，`env:check` 以它為準。

## 分支與發布

`main` 是唯一長期分支。**進入 `main` 就會上線**：CI 通過後，前端自動部署正式站，沒有 staging；API 另需手動部署（步驟見 [deploy/README.md](deploy/README.md)，理由見 [docs/06-decisions.md](docs/06-decisions.md) D11、D12）。

- **外部貢獻**：從 `main` 開短命分支（`feat/...`、`fix/...`、`docs/...`、`chore/...`）→ PR → CI 綠 → 合併。
- **維護者**：可直接提交 `main`。
- **提交前**：`pnpm check`。pre-commit hook 只跑 lint-staged，不含測試。
- **版本**：release-please 從 commit 累積 Release PR，合併後打 `vX.Y.Z`（見 D10）。

## Commit 與 PR 訊息（統一格式，英文）

**Commit**（Conventional Commits，標題 + 可選 body）：

```text
<type>(<scope>): <subject>

<body — 簡述 what/why，可條列>

<footer — 可選：BREAKING CHANGE: ... / Refs #123>
```

- type：`feat | fix | refactor | docs | test | chore | perf | ci | build | style | revert`
- scope（建議）：`web | api | db | shared | content | ai | ci | docs | deps | repo`
- 標題由 commitlint 在 `commit-msg` hook 驗證；body 選填但鼓勵簡述變更。

**PR**：title 同 Conventional Commits；body 用結構化模板（Summary / Changes / Verification / Related，見 `.github/PULL_REQUEST_TEMPLATE.md`）。

## 程式碼風格

- TypeScript strict；ESLint + Prettier（自動套用）。每個 app/package 自帶 `eslint.config.mjs`（共用 root `base`，前端 `@nuxt/eslint`、後端 Nest 例外各自覆寫）；root ESLint 只 lint 根層級設定檔。
- 註解與文件語言：
  - **程式碼註解一律英文**、精簡、解釋 _why_ 而非 _what_，能連結 `docs/` 就連結。中文僅保留在無法乾淨英譯處：檔案內的字面標記（如 `## 題目`、`## 標準解答`）、考卷/系所官方名稱、被引用的畫面文案，以及 zh-TW 日期格式輸出。Zod `.describe()` 為對外 API 文件字串，維持中文。
  - **文件與 README 用繁中**；README 標題統一 `# <名稱> — <一句話描述>`。`docs/` 為規格/決策的唯一來源，新增決策補 `docs/06-decisions.md`。
  - seed 檔（`packages/db/prisma/seed/`）標註中文參照資料，維持中文。
- **腳本輸出**：一行結果 `<名稱>: <結果>`，細節縮排兩格列在下方，問題寫到 stderr。不用裝飾符號；`report-*` 表格裡的記號是資料，不在此限。結束代碼 0 為成功、1 為檢查未通過或執行失敗、2 為參數錯誤。
- 不可變優先、小檔案高內聚、邊界以 Zod 驗證、錯誤完整處理（見 [docs/05-api-conventions.md](docs/05-api-conventions.md)）。
- 測試：app 與 package 用 **Vitest**，`apps/web` 與 `apps/api` 的覆蓋率門檻設在各自的 `vitest.config.ts`，未達標測試即失敗；E2E 尚未實作（見 [docs/09-roadmap.md](docs/09-roadmap.md)）。`tools/` 用 Node 內建 test runner。指令一律從 root 跑，見上方常用指令與 [docs/06-decisions.md](docs/06-decisions.md) D16。

## 貢獻考題內容

考題內容存放於私有 repo [ProGrads-content](https://github.com/yPinn/ProGrads-content)，非本 monorepo；內容契約（`source_url`/`license_status`）與驗證流程見 [docs/03-content-pipeline.md](docs/03-content-pipeline.md)。
