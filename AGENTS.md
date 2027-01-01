# ProGrads

台灣研究所考試的備考網站：歷屆考古題、AI 標準解答、招生資訊、師資名冊。非營利、開源。正式站為 <https://prograds.llazypilot.com>。

不是什麼：不收未公開考題、不放廣告、目前沒有登入、不做全站 AI。

## 兩個 repo

- **本 repo（公開）**：程式碼與文件。
- **`../ProGrads-content`（私有）**：題目、招生、師資等內容。**不得把題目全文或其 PDF 放進本 repo**，公開即等同散布。

## 檔案位置

| 路徑              | 內容                                                 |
| ----------------- | ---------------------------------------------------- |
| `apps/web`        | Nuxt 前端                                            |
| `apps/api`        | NestJS API                                           |
| `packages/shared` | Zod 契約，前後端與內容檔共用                         |
| `packages/db`     | Prisma schema、migration、參照資料 seed              |
| `tools/`          | 離線工具（內容同步與驗證、解題清單、PDF 轉圖、驗算） |
| `deploy/`         | 正式環境的 API 映像、Compose 與部署腳本              |
| `docs/`           | 長期文件，索引見 [docs/README.md](docs/README.md)    |
| `tasks/`          | 本機筆記，不進版控；正式文件不可引用                 |

## 指令

從 root 執行，開發環境的建立步驟見 [CONTRIBUTING.md](CONTRIBUTING.md)。

```bash
pnpm check                     # 提交前檢查：排版、lint、型別、測試
pnpm fix                       # 自動修正 lint 與排版
pnpm --filter <套件名> test    # 只跑單一套件
pnpm content:check             # 內容 repo 的排版與全部契約
pnpm --filter @prograds/content-sync validate <questions|admissions|admission-stats|faculty> <dir>   # 只驗一種
```

## 程式碼看不出來的規則

- **推上 `main` 就是上線**：CI 通過後前端自動部署正式站，沒有 staging。API 與內容由內容 repo 的 Release 流程發布，見 [deploy/README.md](deploy/README.md)。維護者直接提交 `main`，不開功能分支。
- **改文件前先查歸屬**：每個主題只在一處說明，歸屬表在 [docs/06-decisions.md](docs/06-decisions.md) D21。程式行為改變時，同次更新對應文件。
- **`apps/web/DESIGN.md` 與 `design/tokens.legacy.json` 是產生檔**，不要手改。改 `design/tokens.json` 與 CSS 鏡像後執行 `pnpm --filter @prograds/web tokens:build`。
- **按鈕、標籤、圖示走包裝元件與登記表**，規則見 [docs/08-design-system.md](docs/08-design-system.md)。
- **slug 只在 seed 新增**，內容檔不可自創。
- **`human_verified` 只能由真人設定**，AI 複查通過用 `ai_reviewed`。
- **需要 Nuxt 環境的測試**放 `apps/web/test/nuxt/` 或 `app/` 內來源檔旁。放在 `test/` 根目錄會被 typecheck 靜默略過。
- **typecheck 與 lint 通過不代表沒有棄用語法**：查棄用需直接看型別定義的 `@deprecated`。
- 註解用英文、文件用繁體中文；不使用 emoji 或裝飾符號。

## 操作規格

做下列工作前先讀對應規格：

| 工作                     | 規格                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------- |
| 所有內容萃取的共用規則   | [tools/content-sync/EXTRACTION.md](tools/content-sync/EXTRACTION.md)                   |
| 考卷 → 題目              | [tools/content-sync/PROMPT-questions.md](tools/content-sync/PROMPT-questions.md)       |
| 招生簡章                 | [tools/content-sync/PROMPT-admissions.md](tools/content-sync/PROMPT-admissions.md)     |
| 報名人數統計             | [tools/content-sync/PROMPT-registration.md](tools/content-sync/PROMPT-registration.md) |
| 師資名冊                 | [tools/content-sync/PROMPT-faculty.md](tools/content-sync/PROMPT-faculty.md)           |
| 生成標準解答             | [tools/ai-pipeline/PROMPT-generate.md](tools/ai-pipeline/PROMPT-generate.md)           |
| 複查標準解答             | [tools/ai-pipeline/PROMPT-review.md](tools/ai-pipeline/PROMPT-review.md)               |
| 改色、字級、間距 token   | [apps/web/design/README.md](apps/web/design/README.md)                                 |
| 建立 migration           | [packages/db/README.md](packages/db/README.md)                                         |
| 發布、退回、還原正式環境 | [deploy/README.md](deploy/README.md)                                                   |
| 架設、搬遷正式主機       | [deploy/setup.md](deploy/setup.md)                                                     |
| 撰寫或修改文件           | [docs/README.md](docs/README.md) 的撰寫原則                                            |
