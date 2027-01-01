# 工具說明

本文列出整理與檢查內容的工具，以及新增工具時要符合的標準，供開發者閱讀。工具在[內容流程](../docs/03-content-pipeline.md)與[解答流程](../docs/04-ai-pipeline.md)中使用，均為以 tsx 執行的 TypeScript 套件。

- **`content-sync`**（`@prograds/content-sync`）：`ProGrads-content` → Postgres 同步（gray-matter + Zod 驗證 + 冪等 upsert + 合科卷 reconcile + 招生 schedule/departments importer + 報名統計 importer + 師資 importer）。
  執行：`pnpm --filter @prograds/content-sync sync`；離線驗證 `validate <questions|admissions|admission-stats|faculty|sources> <dir>`。
  萃取規格（model-facing）：共用規則 [EXTRACTION.md](./content-sync/EXTRACTION.md)；型別 [題目](./content-sync/PROMPT-questions.md) / [招生](./content-sync/PROMPT-admissions.md) / [報名統計](./content-sync/PROMPT-registration.md) / [師資](./content-sync/PROMPT-faculty.md)。
- **`ai-pipeline`**（`@prograds/ai-pipeline`）：列出缺少標準解答／尚未複查的題目，人工離線生成與複查解答。
  執行：`pnpm --filter @prograds/ai-pipeline list-pending`（待生成）／`list-unreviewed`（已生成待複查）。
  工作流程與規格：生成 [PROMPT-generate.md](./ai-pipeline/PROMPT-generate.md) / 複查
  [PROMPT-review.md](./ai-pipeline/PROMPT-review.md)。
  `CONTENT_DIR` 設在 `tools/ai-pipeline/.env`。
- **`pdf-extract`**（`@prograds/pdf-extract`）：PDF → PNG 頁面圖片（`to-images`）、切割區域（`crop`）、依頁碼拆檔（`split`），也供政大簡章工具逐頁讀取文字。
  執行：`pnpm --filter @prograds/pdf-extract to-images <pdf路徑> [output-dir]`。
  輸出請放在 content repo 的 gitignored `images/raw/questions/...` 或 `images/raw/admissions/...`。
- **[`exam-solvers`](./exam-solvers/README.md)**（`@prograds/exam-solvers`）：計算量大的考題，以程式驗證答案。
- **[`font-subset`](./font-subset/README.md)**：標題明體子集化，不在 workspace 內。
- **`check-env.mjs`**、**`clean.mjs`**：root 的 `pnpm env:check` 與 `pnpm clean`，檢查本機設定與清除建置產物。
- **`wait-for-pages-ci.mjs`**：Cloudflare Pages 建置前等待 CI 通過。

## 取得官方來源

先將私有 repo 放在 `../ProGrads-content`，確認 Git LFS 已下載 PDF，並依[來源格式](../docs/03-content-pipeline.md#官方來源與版本)維護各校清單。下列指令從公開 repo 根目錄執行。請逐次執行，避免同時對同一校發出請求或修改同一份清單。

### 檢查缺件與公告

```bash
pnpm --filter @prograds/content-sync check-sources ../ProGrads-content
pnpm --filter @prograds/content-sync check-sources ../ProGrads-content --school ntu --year 2027 --kind department --online
```

第一行離線檢查所有已登記檔案和報名統計缺口。最前面依日期列出 `due`、`upcoming`。已有分則但缺報名統計時，`missing-registration` 表示缺 PDF 和 YAML，`needs-yaml` 表示已有 PDF。可加 `--json` 供其他工具讀取。

第二行讀取官方發布頁並下載已確認的檔案到記憶體比對，不寫檔。首次執行會列出許多 `unlisted`，代表尚未登記的靜態連結，可能包含舊公告。確認來源後更新清單；動態網頁、非 PDF 或無法唯一辨識的附件交由人工處理。`new` 和 `changed` 分別表示可以取得新檔和內容已更換。`removed` 表示網址回覆 404 或 410，保留本機檔案。

### 下載或匯入

```bash
pnpm --filter @prograds/content-sync fetch-sources ../ProGrads-content --school ntu --year 2027
pnpm --filter @prograds/content-sync fetch-sources ../ProGrads-content --school ntu --year 2027 --kind department --all-departments
pnpm --filter @prograds/content-sync fetch-sources ../ProGrads-content --school nccu --year 2026 --kind paper --id cs
```

第一行只抓清單中已確認且到期的檔案，臺大分則還會核對當年官方目錄。若要保存全校分則，再用第二行依當年度目錄擴充清單並取得所有符合代碼的分則。第三行只取指定的原卷。寫入預設為 `exam`，其他管道加 `--season recommended` 或 `--season in_service`。成功會顯示 `new`、`confirmed`（補齊舊檔來源）或 `unchanged`。

同一輪對同一主機逐筆請求，至少間隔 5 秒，依 `Retry-After` 延後，等候超過兩分鐘則停止該主機。遇到登入、驗證碼或封鎖就停止，不嘗試繞過。`blocked`、`manual` 或 `unverified` 需核對官方頁面。若能正常手動下載，在 PowerShell 執行下列指令，依提示提供本機路徑及官方直連。若直連不同主機，先核對清單的 `hosts`。

```powershell
$file = Read-Host "已下載的 PDF 路徑"
$url = Read-Host "官方 PDF 網址"
pnpm --filter @prograds/content-sync import-source ../ProGrads-content --school nycu --year 2027 --kind prospectus --file $file --url $url
```

下載和匯入都會用 MuPDF 開啟 PDF，檢查頁數並計算 SHA-256。遇到 `error` 或非零結束碼，先檢查出錯的路徑、網址與 LFS 狀態。已成功的檔案可以保留，修正後重跑。

### 確認改版

`fetch-sources` 或 `import-source` 顯示 `changed` 時只會存候選檔。核對兩版後，確定採用新版才執行以下指令。多檔類別需另加 `--id`。舊版尚未保存在目前提交的 Git LFS 歷史時，工具會拒絕替換。

```powershell
$sha = Read-Host "已核對的候選檔完整 SHA-256"
pnpm --filter @prograds/content-sync fetch-sources ../ProGrads-content --school ntu --year 2027 --kind prospectus --accept $sha
```

看到 `accepted` 後重跑離線檢查與 `pnpm content:check`。CI 只驗清單格式，不下載官方檔案。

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

## 政大考試入學分則草稿

先備妥私有 repo 的 `sources/nccu.yml` 與清單所列 PDF。從公開 repo 根目錄指定內容目錄、西元學年和新的私有輸出目錄。工具會核對檔案雜湊和頁數，不連網、不寫入資料庫。

```bash
pnpm --filter @prograds/content-sync draft-nccu ../ProGrads-content 2027 ../nccu-draft --previous
pnpm --filter @prograds/content-sync validate admissions ../nccu-draft/admissions
```

到 `../nccu-draft/reports/nccu-2027.md` 查頁碼、略過的組別和待核對項目。依[招生操作規格](./content-sync/PROMPT-admissions.md#政大分則初稿)核對並補齊 `../nccu-draft/admissions/2027/nccu/departments.yml` 後再驗證。草稿或報告已存在時須改用新目錄。同步不完整的檔案會移除漏列的組別。

## 內容契約驗證

不要維護一份和 `ProGrads-content` 分離的 fixture seed 作為資料真相。內容契約以三層維持：

- `packages/shared` 的 Zod schema 定義 frontmatter/YAML 結構。
- `tools/content-sync` 的 parser 與單元測試驗證 path、frontmatter、body section 的最小契約。
- 實際內容以 content repo 驗證：排版 → 契約 → 入庫，指令列於[驗證閘門](./content-sync/EXTRACTION.md#驗證閘門)。

若需要測試新 schema，先用極小 inline sample 覆蓋 parser/schema 邊界；不要建立長期維護的平行內容資料集。

## 自動寫回內容的要求

- markdown 寫回必須有單元測試；大量自動寫回前先支援 dry-run 或 preview。
- 寫回後以 `pnpm content:check` 為完成門檻，再視需要 `pnpm sync`。
