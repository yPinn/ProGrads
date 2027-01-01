# tools — 離線腳本

TypeScript + tsx 執行的 workspace 套件。流程見
[docs/03-content-pipeline.md](../docs/03-content-pipeline.md) 與
[docs/04-ai-pipeline.md](../docs/04-ai-pipeline.md)。

- **`content-sync`**（`@prograds/content-sync`）：`ProGrads-content` → Postgres 同步（gray-matter + Zod 驗證 + 冪等 upsert + 合科卷 reconcile + 招生 schedule/departments importer + 報名統計 importer + 師資 importer）。
  執行：`pnpm --filter @prograds/content-sync sync`；離線驗證 `validate <questions|admissions|admission-stats|faculty> <dir>`。
  萃取規格（model-facing）：共用規則 [EXTRACTION.md](./content-sync/EXTRACTION.md)；型別 [題目](./content-sync/PROMPT-questions.md) / [招生](./content-sync/PROMPT-admissions.md) / [報名統計](./content-sync/PROMPT-registration.md) / [師資](./content-sync/PROMPT-faculty.md)。
- **`ai-pipeline`**（`@prograds/ai-pipeline`）：列出缺少標準解答／尚未複查的題目，人工離線生成與複查解答。
  執行：`pnpm --filter @prograds/ai-pipeline list-pending`（待生成）／`list-unreviewed`（已生成待複查）。
  工作流程與規格：生成 [PROMPT-generate.md](./ai-pipeline/PROMPT-generate.md) / 複查
  [PROMPT-review.md](./ai-pipeline/PROMPT-review.md)。
  `CONTENT_DIR` 設在 `tools/ai-pipeline/.env`。
- **`pdf-extract`**（`@prograds/pdf-extract`）：PDF → PNG 頁面圖片（`to-images`）、切割區域（`crop`）、依頁碼拆檔（`split`），供 AI 視覺萃取用。
  執行：`pnpm --filter @prograds/pdf-extract to-images <pdf路徑> [output-dir]`。
  輸出請放在 content repo 的 gitignored `images/raw/questions/...` 或 `images/raw/admissions/...`。
- **`exam-solvers`**（`@prograds/exam-solvers`）：計算量大的考題，以程式驗證答案，見 [README](./exam-solvers/README.md)。
- **`font-subset`**：標題明體子集化，不在 workspace 內，見 [README](./font-subset/README.md)。
- **`check-env.mjs`**、**`clean.mjs`**：root 的 `pnpm env:check` 與 `pnpm clean`，見 [CONTRIBUTING](../CONTRIBUTING.md) §本機環境。
- **`wait-for-pages-ci.mjs`**：Cloudflare Pages 建置前等待 CI 通過，見 [docs/01](../docs/01-architecture.md) §部署拓樸。

## 工具腳本標準

所有 workspace tool 至少維持：

- `lint`：ESLint 唯讀檢查。
- `lint:fix`：ESLint 自動修復。
- `typecheck`：`tsc --noEmit`。

會解析資料、寫檔、同步資料庫或修改 markdown 的 tool 必須另外提供 `test`。測試優先覆蓋 parser、path contract、frontmatter/body mutation、prune/delete 類邏輯與錯誤 exit path；純 one-off 轉檔工具可先以 `typecheck` + CLI usage/error behavior 為最低門檻。

主指令 script 命名其**動作或產出**（verb-led kebab-case，如 `sync`、`crop`、`solve`、`to-images`），不可用裸名詞；同類子變體用 `:` 後綴（如 `sync:prune`）。

> `font-subset` 為刻意排除於 workspace 的獨立 npm 工具（重型 native 依賴 cn-font-split，見 `pnpm-workspace.yaml`），僅提供 `build`，不受本標準約束。

CLI 行為需一致：

- 缺必要參數時輸出 `Usage:` 並以 non-zero exit code 結束。
- 找不到輸入檔、env 未設定、資料契約不符時，錯誤訊息需指出可修正的欄位或路徑。
- 會修改外部狀態的工具應提供 dry-run、preview 或明確驗證流程；若目前不支援 dry-run，README/PROMPT 必須列出修改前後的驗證指令。

## 內容契約驗證

不要維護一份和 `ProGrads-content` 分離的 fixture seed 作為資料真相。內容契約以三層維持：

- `packages/shared` 的 Zod schema 定義 frontmatter/YAML 結構。
- `tools/content-sync` 的 parser 與單元測試驗證 path、frontmatter、body section 的最小契約。
- 實際內容以 content repo 驗證：排版 → 契約 → 入庫，指令見 [EXTRACTION.md](./content-sync/EXTRACTION.md) §驗證閘門。

若需要測試新 schema，先用極小 inline sample 覆蓋 parser/schema 邊界；不要建立長期維護的平行內容資料集。

## 自動寫回內容的要求

- markdown 寫回必須有單元測試；大量自動寫回前先支援 dry-run 或 preview。
- 寫回後以 `pnpm content:check` 為完成門檻，再視需要 `pnpm sync`。
