# 貢獻指南

感謝您協助改善 ProGrads。本指南說明如何在自己的電腦上重現開發環境，以及提交變更時需要遵守的規範。專案的背景請見《[文件總覽](docs/README.md)》。

只想回報錯誤或提出建議時，不需要建立環境，請直接[建立 Issue](https://github.com/yPinn/ProGrads/issues/new/choose)。

## 建立開發環境

### 步驟一：安裝必要軟體

- [Git](https://git-scm.com/downloads)
- [Node.js](https://nodejs.org/)，版本記載於專案的 `.nvmrc`
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)，安裝後請保持開啟

### 步驟二：下載專案並安裝套件

```bash
git clone https://github.com/yPinn/ProGrads.git
cd ProGrads
corepack enable
pnpm install
```

`corepack` 會依專案設定自動取得正確版本的 pnpm，不需要另外安裝。

### 步驟三：建立設定檔

範本的預設值可以直接使用，不需要修改。

```bash
cp packages/db/.env.example packages/db/.env
cp apps/api/.env.example apps/api/.env
cp tools/content-sync/.env.example tools/content-sync/.env
pnpm env:check
```

最後一行會檢查設定檔是否齊全且彼此一致。

### 步驟四：建立資料庫

```bash
pnpm build
docker compose up -d --wait postgres
pnpm db:refresh
```

`pnpm db:refresh` 會建立資料表，並填入學校與科目等基本資料。

題目存放在私有內容庫。沒有權限時會略過題目，網站仍可正常執行。有權限者請將內容庫下載到專案旁的 `ProGrads-content` 資料夾，在 `tools/content-sync/.env` 將 `CONTENT_DIR` 設為該資料夾的完整路徑，再重新執行 `pnpm db:refresh`。

### 步驟五：啟動專案

```bash
pnpm dev
```

啟動後可以開啟下列網址：

- 網站：<http://localhost:3000>
- API 文件：<http://localhost:8088/api/v1/docs>

之後每次開發，只需確認 Docker 已開啟，再執行 `pnpm dev`。

## 常用指令

所有指令都在專案的根資料夾執行。

| 指令                 | 用途                                             |
| -------------------- | ------------------------------------------------ |
| `pnpm dev`           | 啟動網站與 API                                   |
| `pnpm check`         | 提交前的完整檢查，包含排版、程式規範、型別與測試 |
| `pnpm fix`           | 自動修正排版與程式規範                           |
| `pnpm build`         | 建置所有程式                                     |
| `pnpm env:check`     | 檢查設定檔，只顯示變數名稱，不顯示內容           |
| `pnpm db:refresh`    | 更新資料表、基本資料與內容，不會清除既有資料     |
| `pnpm content:check` | 檢查內容庫的排版與格式，不需要資料庫             |
| `pnpm content:fix`   | 自動修正內容庫的排版                             |
| `pnpm sync`          | 將內容寫入本機資料庫                             |
| `pnpm sync:prune`    | 寫入內容，並刪除內容庫中已移除的資料             |
| `pnpm clean`         | 刪除建置產物與暫存，執行前請先停止 `pnpm dev`    |

只處理單一套件時，使用 `pnpm --filter <套件名稱> <指令>`。

設定檔範本中，未加註解的變數為必填，加上註解的為選填。新增或移除變數時，請同時更新範本。

## 提交變更

`main` 是唯一的長期分支，合併後就會上線，沒有測試環境。

1. 從 `main` 建立分支，名稱以類型開頭，例如 `feat/`、`fix/` 或 `docs/`。
2. 完成修改後執行 `pnpm check`。
3. 送出 Pull Request，並依範本填寫說明。
4. 通過自動檢查與審閱後合併。

專案維護者可以直接提交至 `main`。

### 提交訊息

提交訊息與 Pull Request 一律使用英文，並遵循 [Conventional Commits](https://www.conventionalcommits.org/)：

```text
<type>(<scope>): <subject>

<body: why the change is needed and what behaves differently>
```

- **type**：`feat`、`fix`、`refactor`、`docs`、`test`、`chore`、`perf`、`ci`、`build`、`style`、`revert`
- **scope**：`web`、`api`、`db`、`shared`、`content`、`ai`、`ci`、`docs`、`deps`、`repo`

## 撰寫規範

### 程式

- 排版與規範由工具檢查，設定位於各套件的 `eslint.config.mjs`。
- 註解使用英文，說明原因而非重述程式。考卷名稱、畫面文字與檔案中的固定標記等內容可保留中文。
- 所有外部輸入都必須以 Zod 驗證。
- 網頁與 API 設有測試覆蓋率門檻，未達標即視為測試失敗。
- 腳本以一行 `<名稱>: <結果>` 輸出結果，細節縮排列於下方，錯誤寫入 stderr。結束代碼 0 代表成功，1 代表失敗，2 代表參數錯誤。

### 文件

文件使用繁體中文，不使用裝飾符號。寫作方式與分類請依照《文件總覽》的[撰寫原則](docs/README.md#撰寫原則)。

### 考題內容

考題不放入本專案。內容的格式與檢查方式請見《[內容格式與流程](docs/03-content-pipeline.md)》。

## 相關文件

- [系統架構](docs/01-architecture.md)：各部分的分工。
- [決策紀錄](docs/06-decisions.md)：D11 說明分支策略，D15 與 D16 說明開發工具的選擇。
