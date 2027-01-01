# ProGrads

台灣研究所「備考作戰中心」：歷屆考古題整理、AI 解題（標準解答 + 知識點延伸）、各校報名情報與行事曆。純非營利、開源。

> Exam-prep platform for Taiwan graduate school admissions — curated past exams, AI-generated model answers, and structured admissions data. Non-profit, open source.

[![CI](https://github.com/yPinn/ProGrads/actions/workflows/ci.yml/badge.svg)](https://github.com/yPinn/ProGrads/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](docs/01-architecture.md)

網站：<https://prograds.llazypilot.com>

## 這是什麼

把散落在補習班官網、PTT、各校招生處的備考資訊，整合成結構化、可互動、附 AI 解析的單一入口——從「該考哪間、怎麼準備」到「考古題練到會」。近期先把**資管 / 資工**做完整（考科高度重疊），之後再擴充其他科系；已收錄的會計所、政大文學院等內容會保留；產品定位見 [docs/00-product.md](docs/00-product.md)。

工程上兩個值得一提的設計：資料模型是拿多校簡章實測壓出來的去系所化設計，不是憑分類慣例臆測（見 [docs/02-data-model.md](docs/02-data-model.md) §關鍵洞見）；AI 標準解答走離線生成，經 AI 或人工複查並標示狀態，刻意不接按量計費 API 以控管成本與品質（見 [docs/06-decisions.md](docs/06-decisions.md) D19）。

## 專案結構

```text
apps/web        Nuxt 前端（CF Pages）
apps/api        NestJS 後端（自有 server）
packages/shared Zod 型別與契約（前後端共用）
packages/db     Prisma schema 與 client
tools/          離線工具：內容同步與驗證、解題清單、PDF 轉圖、驗算
deploy/         正式環境的 API 映像與 Compose
docs/           規格與決策文件
```

## 文件

- **[docs/](docs/README.md)**：產品、架構、資料模型、決策與 roadmap 的索引。
- **[CONTRIBUTING.md](CONTRIBUTING.md)**：環境設定、常用指令、提交規範。
- **[AGENTS.md](AGENTS.md)**：AI 工具在本 repo 工作的規則。

## 技術棧

Nuxt（Cloudflare Pages）+ NestJS（Fastify adapter）+ PostgreSQL/Prisma + TypeScript strict + Zod 全棧契約，monorepo（pnpm + Turborepo）。細節與取捨見 [docs/01-architecture.md](docs/01-architecture.md)。

## 開發

需求：Node 24、pnpm 11、Docker。步驟見 [CONTRIBUTING.md](CONTRIBUTING.md) §環境與初始化；沒有私有內容 repo 也能啟動，只是題庫為空。

## 授權

- **程式碼**：MIT（見 [LICENSE](LICENSE)）。
- **考題內容**：著作權屬各來源（學校/命題者），僅收錄官方公開者並附 `source_url`，依各校條款使用，非 MIT 範圍。詳見 [docs/00-product.md](docs/00-product.md)。
