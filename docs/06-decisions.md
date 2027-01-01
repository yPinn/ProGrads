# 06 — 決策紀錄（ADR）

精簡版架構決策紀錄。每條：決策 / 理由 / 取捨。實際做法與原決策不同時，在該條補「現況」。

## D1. 純非營利、不放廣告

- **決策**：不收費、不放廣告。
- **理由**：廣告=營利性質，削弱合理使用主張；學習用定位。
- **取捨**：AI 成本靠離線預生成 + 快取 + BYOK + 捐贈支應。

## D2. 考題只收官方已公開者 + 附來源

- **決策**：不完整照搬未公開考題；以官方公開 + 連結為主。
- **理由**：附來源 ≠ 重製授權；大量完整照搬即使免費仍有著作權風險。
- **取捨**：價值放在 AI 解析（原創）。可逐校索取授權建白名單。

## D3. AI 雙層：Claude 離線防線 + Groq 線上擴充

- **決策**：標準解答由 Claude 離線生成（檔案），Groq 線上 grounded 擴充。
- **理由**：品質防線 + 成本可控；線上模型被 grounding 框住不得改結論。
- **現況**：離線層為人在環路（人工依 prompt 生成，長期不接 API，見 D19）；線上 Groq 層尚未實作。
  詳見 [04-ai-pipeline.md](04-ai-pipeline.md)。

## D4. 前端 Nuxt，部署 Cloudflare Pages

- **理由**：內容站 SEO 是命脈，需 SSR/prerender；Vue SPA SEO 致命。
- **取捨**：CF 邊緣碰不到 DB → 內容走 server-driven 渲染、動態走 server API。
- **內容頁渲染策略：runtime SSR + CF 邊緣快取（非 build 時 prerender）**——CF worker 每請求即時
  render，server 端呼叫 `apps/api`，API 回應在邊緣快取（做法見
  [01-architecture.md](01-architecture.md) §渲染策略）。
  - **理由**：免在 build 時列舉題庫/系所/教師的上千條動態路由；內容（`review_status` 更新、新題）
    不必等重新 build 就能反映；MVP 全匿名無 auth cookie，API 回應可安全被邊緣快取，非營利成本
    靠快取命中率壓低，不必犧牲新鮮度換 prerender 的零邊際成本。
  - **取捨**：相對 build 時 prerender，多了「首次未命中快取時」的一次 API 呼叫成本；換來免路由
    列舉與內容即時性。
  - **現況**：各頁的渲染方式見 [01-architecture.md](01-architecture.md) §渲染策略。

## D5. 後端 NestJS（Fastify adapter）

- **決策**：NestJS + `@nestjs/platform-fastify`。
- **理由**：開源、預期多貢獻者 → 強制結構降低協作/review/上手成本。
- **取捨**：較重、樣板多；以紀律（DI 只接線、薄 controller、Repository）保留可攜與可替換效能。曾評估 Nitro/Fastify/Hono：Nitro=與 Nuxt 同源但 churn、Fastify=治理最穩、Hono=展望最佳但年輕；多貢獻者情境下 Nest 的結構紅利勝出。

## D6. ORM Prisma

- **決策**：Prisma（非 Drizzle）。
- **理由**：與 Nest 同一「為協作而選」邏輯——Nest 生態範例多、`schema.prisma` 直觀、migration 成熟，降低貢獻門檻。
- **取捨**：比 Drizzle 稍重。

## D7. 全棧 TypeScript（strict）

- **決策**：TS 全棧。
- **理由**：NestJS 實質強制；Prisma/Zod 型別紅利；型別=貢獻者活文件。
- **取捨**：近零成本（框架內建轉譯）。不用 TS = 放棄 Nest 與型別紅利，與前述決策矛盾。

## D8. Monorepo（pnpm + Turborepo）

- **決策**：monorepo，apps/web + apps/api + packages/shared + packages/db。
- **理由**：前後端仍各自獨立部署（分離），但能共用 Zod 契約達成型別一致。
- **取捨**：若改兩個獨立 repo，共用契約需發 npm 套件或 submodule，摩擦較大。

## D9. 提醒通路

- **決策**：先做 Email（Resend）；LINE 後期。
- **理由**：LINE Notify 已於 2025-03-31 終止，改用 LINE Messaging API（官方帳號）成本較高，延後。
- **現況（2027-01）**：先提供行事曆檔匯出，Email 延後。考生要追蹤的日期不多，匯入自己的行事曆就有提醒，也不必保管信箱。

## D10. 版號：單一產品版號

- **決策**：整個 monorepo 一個 SemVer 產品版號，不做前後端兩條版號。由前後端任一 Conventional Commit 共同驅動（`feat`→minor、`fix`→patch）。MVP 前 `0.x`，公開上線升 `1.0.0`。
- **現況**：第一個 Release PR（0.1.0）尚未合併，所以還沒有任何版本 tag 或 CHANGELOG。
- **做法**：release-please（single 模式）自動 bump 根 `package.json` + 產 `CHANGELOG.md` + 打 `vX.Y.Z` tag；apps `package.json` 維持 `private` + `0.0.0`。
- **相容性分離**：後端對外相容走 `/api/v1` 路徑版號（見 [05-api-conventions.md](05-api-conventions.md)），與產品版號脫鉤、極少變動；前端無外部 consumer，不需版號。
- **取捨**：捨棄 per-app 獨立版號（過於細碎難維護），改以 scope（`web`/`api`）在 CHANGELOG 區分變更來源。

## D11. 分支策略：trunk-based，單一 `main`

- **決策**：`main` 是唯一長期分支，不使用長命 `develop`。維護者可直接提交 `main`；外部貢獻走短命分支 → PR → CI 綠 → 合併。
- **理由**：solo/小團隊用 Git Flow 過重。
- **現況**：分支保護要求 PR 與 CI，管理者不受限。原訂的 `production` 晉升分支從未使用，已於 2027-01 刪除。

## D12. 部署環境：目前只有 dev 與 prod

- **決策（2026-06）**：原訂 dev / preview / staging / prod 四層，`main` 部署到 staging、release tag 晉升 prod。
- **現況（2026-11 起）**：`main` 直接部署正式站，以 CI 通過為閘門（見 [01-architecture.md](01-architecture.md) §部署拓樸）。staging 未建置。
- **影響**：合併到 `main` 就等於上線，沒有中間環境可先試。需要 staging 時再啟用原方案。
- **持續適用**：設定走環境變數、每環境獨立 DB 與密鑰。

## D13. Zod 固定 v3

- **決策**：全棧 Zod 鎖 **v3**（非 v4）。
- **理由**：決策當時 `@vee-validate/zod` 與 `nestjs-zod` 只支援 Zod 3。
- **現況**：兩個理由都已消失——vee-validate 已移除，已安裝的 `nestjs-zod` 5 也支援 Zod 4。仍留在 v3 只是因為尚未評估升級。

## D14. 前端內容渲染不使用 Nuxt Content 索引

- **決策**：移除直接 `@nuxt/content` 與 `content.config.ts`，前端內容來源統一走 API；Markdown 題幹/解析只保留 `@nuxtjs/mdc` 渲染。
- **理由**：目前沒有使用 Nuxt Content collection；保留 Content 會讓 Cloudflare Pages build/typecheck 出現不必要的 D1/storage 設定疑慮。
- **釐清**：PostgreSQL 仍是唯一應用 DB（後端，Prisma）；前端不維護額外內容索引。
- **附帶**：`ogImage` 暫停用（需原生 renderer，日後啟用）。

## D15. Toolchain：Node 24 LTS + pnpm 11

- **決策**：Node 目標 **24（Active LTS）**（`.nvmrc`；`engines` 最低 `>=22`）；pnpm **11.9.0**（由 `packageManager` 鎖定、corepack 取用）。評估階段一度因「剛發布、未夠成熟」捨棄 pnpm 11、鎖 10.34.3，後續改採 pnpm 11 並穩定運作至今，此處更新為現況。
- **pnpm 11 兩個非直覺設定**：
  - **build script 預設封鎖**（安全性）→ 以 `pnpm.allowBuilds`（pnpm 10.26+/11 起取代 `onlyBuiltDependencies` 的新欄位）明確授權原生套件安裝腳本：`@parcel/watcher`、`@prisma/client`、`@prisma/engines`、`esbuild`、`prisma`、`sharp`、`unrs-resolver`、`vue-demi` 皆設 `true`；`@scarf/scarf` 明確設 `false` 跳過其 telemetry-only postinstall；`better-sqlite3`（`@nuxt/ui` → `@nuxt/content` → `db0` 的 optional 傳遞依賴，非直接依賴，app 內未使用）明確設 `false` 跳過其原生編譯（Windows 上需完整 MSVC C++ 工具鏈，不值得為一個用不到的 optional driver 安裝）。
  - **嚴格 node_modules（不 hoist）**→ 程式直接 import 的套件須列為直接依賴，故 `tailwindcss` 加進 `apps/web`（`main.css` 的 `@import "tailwindcss"`）。
- **維護**：Dependabot 每月檢查一次，npm 與 GitHub Actions 的更新各彙整成一個 PR；npm 的 major 版本不自動開 PR，以穩定性為先，由人工逐一升級（`pnpm outdated -r` 可列出）。

## D16. 品質工具鏈：統一 Vitest + 各套件自帶 ESLint

- **決策**：測試 runner 全棧統一 **Vitest**（不採後端 Jest）；lint/typecheck/test/format 由 **Turborepo** 從 root 單一入口 fan-out。每個有 lint 的 app/package **自帶 `eslint.config.mjs`**（共用 root 匯出的 `base`，前端 `@nuxt/eslint`、後端 Nest 例外各自覆寫）；root ESLint 只 lint 根層級設定檔，避免重複 lint。
- **理由**：前後端框架天生不同（Nuxt vs Nest），硬塞單一巨型 config 更糟；「規則共用一份 `base`、差異各自覆寫」兼顧一致與隔離。Vitest 與 ESM/Vite 生態契合，前後端同一 runner 降低心智負擔。
- **取捨**：因 pnpm 嚴格 node_modules（不 hoist，見 D15），Vitest 須列為各套件直接 devDep；`packages/db` 只有 schema、seed 與 re-export，沒有測試。
- **入口**：日常一律 root 下 `pnpm check` 與 `pnpm fix`（turbo 自動分派、排序、快取）；針對單一套件用 `pnpm -F <name> <task>`。

## D17. 使用者身分：延後至第二階段、OAuth-only（不存密碼）

- **決策**：MVP 全匿名公開（對齊 SEO 命脈），不做登入；身分功能延到第二階段（做題記錄/弱點儀表板/線上追問）才上。屆時採 **OAuth-only**：不存密碼/憑證，只存最小身分對照列（`provider, providerUserId, email?, displayName?`），後端自簽 httpOnly JWT session cookie（父網域），沿用既定 `@nestjs/jwt + passport`（見 [01-architecture.md](01-architecture.md) BOM）。
- **Provider**：首發 **Google**（普及率最高、整合成熟）；**LINE Login** 後續可考慮（與 D9 LINE 推播一條龍）；GitHub/Apple 暫不需要。
- **MVP 提醒訂閱**：用純 email double opt-in，**不綁帳號**（`reminder_subscription` 獨立於 `user`），避免為單一功能提早引入 auth。
- **理由**：非營利開源 → 不碰密碼即移除外洩責任、密碼重設流程與大半法遵負擔；OAuth 仍需一列本地身分以掛載 per-user 資料，但那是外部身分對照鍵、非「帳號」。
- **取捨**：捨棄裝置端純匿名（零 PII，但換裝置/清快取即遺失、無法跨裝置同步、無法長社群），換取跨裝置同步與未來社群可行性。**此取捨已由 D24 調整：先做裝置端，登入後補。**
- **現況**：僅在文件預留決策與模型草圖（見 [02-data-model.md](02-data-model.md)）；**不建 model、不跑 migration**，第二階段才落地。

## D18. 師資（faculty）納入 MVP 正式核心功能

- **決策**：師資陣容頁（系所教授/實驗室/研究方向）列為 MVP 第 5 項正式功能，非附屬/實驗性模組。
- **理由**：schema（`FacultyMember`/`FacultyThesis`/`FacultyDegree`）、content pipeline、API、前端頁面已完整落地
  （10 校內容），且直接支援產品定位「該考哪間」的選校決策，與價值主張一致。
- **現況**：`00-product.md` MVP 清單已補列第 5 項；此前落地已久卻未寫入產品文件，屬本次文件翻新修正。

## D19. AI 離線生成不做程式化批次自動化，維持人工透過 Claude Code 逐題生成

- **決策**：`tools/ai-pipeline` 的 self-consistency 投票 / 佇列批次架構（04-ai-pipeline.md 原「規劃中設計」）**不採用**；
  離線生成長期維持人在環路：人／Claude Code session 依 `PROMPT-generate.md` 逐題手動生成，`tools/ai-pipeline`
  僅保留 `list-pending`／`list-unreviewed`（掃描待處理／待複查）+ `patch.ts`（寫回 markdown）等輔助腳本，
  repo 不安裝 `@anthropic-ai/sdk`。
- **理由**：程式化呼叫 API（含 self-consistency 多次投票）會產生按 token 計費的額外費用；Claude Code session
  本身已是人在環路，每題都有人審查，self-consistency 投票要解決的「降低單次生成隨機錯誤」已被人工把關涵蓋，
  不需要再疊加一層自動化重複解決同一問題。
- **取捨**：放棄批次吞吐量（無法無人值守大量生成），換取零額外 API 成本，且複雜度維持在「兩支輔助腳本」而非
  佇列/重試/CLI 基礎設施。若未來出現大量無人值守生成的明確需求（例如題量遠超人工產能），再重新評估。
- **複查**：正確性複查用 Codex（跨模型交叉檢查）或人工，走訂閱方案（固定月費），不按 token 計費，與本決策
  成本原則一致。複查通過但無人親自看過的題目，`review_status` 設為 `ai_reviewed`；`human_verified` 徽章
  嚴格保留給真人簽核（不會由複查自動觸發），避免信任徽章失真（見 [04-ai-pipeline.md](04-ai-pipeline.md)）。
- **同原則延伸**：目前不打算做全站 AI 功能；若未來重新評估有此需求，預設方向是 Groq + skill（沿用線上層
  既有的免費 API + grounding 模式），而非改接 Claude/OpenAI 按量計費 API，維持同一套成本原則。

## D20. `AdmissionRound.quota`（考試入學）是簡章公告時的名額下限，非流用後定案值

- **決策**：`departments.yml` 抽自簡章的 `quota` 照舊直接存入 `AdmissionRound.quota`，**不**額外做「名額流用」
  修正管線；文件中註明此為已知限制，不視為資料錯誤。
- **背景**：台灣碩士班招生慣例為「甄試（推甄）先辦、考試入學後辦」；甄試備取遞補後若仍有缺額，該名額會
  「流用」併入考試入學，使考試入學實際可用名額只增不減。以 NTU（「碩士班甄試名額流用暨流用後碩招可口試
  名額異動一覽表」）、NTUT（「碩士班甄試備取生遞補後仍有缺額時，其招生名額得流用至碩士一般招生」）、NCKU
  （「其餘各學系所遞補作業⋯期限截止後不再遞補，其缺額併入一般招生考試補足」）三校官方簡章／公告互相佐證，
  確認方向一致、非個案。
- **115 學年度三校完整時序核實**（2026-07-23，逐校官方「重要日程表」原文核對）：

  | 階段                                              | NTHU                        | NTU                  | NYCU                          |
  | ------------------------------------------------- | --------------------------- | -------------------- | ----------------------------- |
  | 甄試報名                                          | 2025-10-08~10-14            | 2025-10-01~10-08     | ~10 月中旬前（推算）          |
  | 甄試放榜                                          | 3 梯：11-07/11-14/11-21     | 2 梯：11-05/11-20    | 2 梯：11-07/11-20             |
  | **甄試備取遞補截止（流用日）**                    | **2026-01-30**              | **2026-01-22 12:00** | **2026-02-23**                |
  | 考試報名（`admission-stats/` 報名人數表所在窗口） | 2025-12-02~12-09            | 2025-12-02~12-09     | 2025-12-09~12-16              |
  | 考試筆試                                          | 2026-02-04~05               | 2026-02-01~02        | 2026-02-04~06                 |
  | 考試放榜                                          | 03-06（初試）/03-27（複試） | 03-09/03-23          | 03-06（第1梯）/03-24（第2梯） |

  **NTHU／NTU**：流用截止（01-30／01-22）都**早於**考試筆試——流用在筆試前就定案，考試入學從筆試當天起用
  的已是流用後名額。**NYCU 是例外**：流用作業一路到 **02-23**，**晚於**考試筆試（02-04~06）——考生應試時
  還不知道最終流用後名額，流用結果要到放榜（03-06）前才定案。三校皆同：**考試報名一律發生在流用截止之
  前**，考生報名當下永遠不知道確切最終名額。

- **理由**：簡章公告時間點早於甄試放榜，此時的 `quota` 必然是「流用前」數字；但因流用只單向增加考試入學
  名額（甄試 → 考試，不會反向），該數字是**下限、不是錯誤值**——用它算出的錄取率是保守（偏高）估計，方向
  已知、可解讀，不需要另建「流用表」抽取管線去追一個持續變動、且對錄取率判斷影響有限的修正值。
- **取捨**：`AdmissionRound.quota`／未來算的錄取率在流用發生的系所組會偏保守；換取不必為「名額流用表」
  （格式不統一、公告時間點不一，各校甚至同校不同學程規則不同，如 NCKU 智慧半導體學程另有獨立流用規則）
  另建一條內容抽取管線的複雜度。
- **關聯**：`AdmissionRound.applicants`（`admission-stats/` 樹，見 [03-content-pipeline.md](03-content-pipeline.md) §報名統計資料）不受影響——報名人數與
  名額流用是兩個獨立事實、獨立文件，發生時序也不同（見上表：報名人數表所在的考試報名窗口，一律早於流用
  截止日）。
- **若未來要做**：`AdmissionRound.admitted`（錄取情況）與名額流用表都是校方公告的**放榜後**獨立文件（如
  NTU 教務處「錄取情況」分頁已有連結），屆時可比照 `admission-stats/` 的 `registration.yml` 模式各自新增
  一種內容檔／sync（如 `admission-stats/{year}/{school}/[{season}/]result.yml`），而非現在就做。

## D21. 文件架構：主題單一歸屬 + 兩層維護基準

- **決策**：每個主題只在一處完整說明，其餘文件只連結。歸屬如下：

  | 主題                                             | 歸屬                                        |
  | ------------------------------------------------ | ------------------------------------------- |
  | AI 工具的工作規則、檔案位置、操作規格索引        | `AGENTS.md`（`CLAUDE.md` 只匯入它）         |
  | 專案簡介                                         | `README.md`                                 |
  | 環境設定、常用指令、分支、commit／PR、程式碼風格 | `CONTRIBUTING.md`                           |
  | 產品定位與範圍                                   | `00-product.md`                             |
  | 架構、部署拓樸、技術棧                           | `01-architecture.md`                        |
  | 正式環境的部署、退回、內容更新步驟               | `deploy/README.md`                          |
  | 資料模型                                         | `02-data-model.md`                          |
  | 內容格式、目錄、同步行為                         | `03-content-pipeline.md`                    |
  | 工具清單與腳本標準                               | `tools/README.md`                           |
  | 內容驗證指令、萃取共用規則                       | `tools/content-sync/EXTRACTION.md`          |
  | 各類內容的萃取與解題方法                         | `tools/*/PROMPT-*.md`                       |
  | 設計理由（why）                                  | 本檔                                        |
  | 待辦、缺口、延後項目                             | `09-roadmap.md`                             |
  | 視覺規格（產生檔）／產品語氣                     | `apps/web/DESIGN.md`／`apps/web/PRODUCT.md` |

- **兩層基準**：**參考層**（`00`–`05`、`08`）描述現況，隨程式碼更新；**日誌層**（本檔、`09`）描述會被推翻的判斷，條列優先。未實作的功能不寫成完整案例。
- **理由**：文件多由 AI 依需求更新，沒有人固定巡查。同一事實只留一份，才不會各自過時。
- **取捨**：讀者偶爾要多點一次連結。

## D22. Content 路徑 season 段改用 admission_type 原字，取消獨立詞彙

- **決策**：`admissions/`、`admission-stats/` 路徑 season 段直接用 `admission_type` 字面值（`recommended`/`in_service`），取消原本各自的詞彙（`recruit`/`in-service`）；`exam` 仍預設省略。
- **背景**：路徑詞彙與 DB/YAML 詞彙分開維護（程式碼兩處對照表 + 三份文件），屬雙重事實來源，曾因此建錯路徑名（卡在 sync 而非 validate）。查證台灣校務英譯慣例（「推甄」譯 Admission through Recommendation）與 REST 路徑/enum 對映慣例（路徑段應為 enum 值本身的大小寫轉換，非另一個字），皆指向 `recommended`。
- **理由**：路徑段=enum 值時驗證可直接比對共用 Zod enum，不必另維護對照表，消除「查表才知道對應」的出錯面。
- **取捨**：既有 `ncku/recruit`、`nycu/recruit` 已改名（見對應 commit）；日後文件提到 season 段一律用 `admission_type` 字面值，不用再教一套詞彙。

## D23. 近期範圍縮小到資工、資管

- **決策（2027-01）**：新增題目與解答只做資工、資管；會計等其他科系與師資名冊暫停擴充。**這是暫時的順序安排，最終仍要涵蓋各類研究所。**
- **理由**：題庫只有 31 卷，且沒有交大、清大、成大；同時擴多個科系，會讓每一科都不夠用。競品的題量無法追趕，單一科系做完整才有差異。
- **不受影響**：已上線的內容全部保留並持續修正錯誤；招生日程對所有已收錄學校更新。
- **恢復擴充的條件**：交大、台大、成大、中央、清大的資工考科各有近五年題目與解答，且流量顯示有人使用。

## D24. 做題記錄先存在瀏覽器，帳號後補

- **決策（2027-01）**：做題記錄、錯題本、志願清單先存在使用者的瀏覽器，不需登入。調整 D17 原本「做題記錄必須先有帳號」的前提；D17 的 OAuth-only 原則不變。
- **理由**：不必登入就能用，維護者也不必保管個資；登入、資料表與同步的成本，等確定有人使用再付。
- **取捨**：換裝置、清除瀏覽器資料就會遺失，畫面上必須明講。
- **為帳號預留**：記錄以題目的 `question_id` 為鍵，並帶作答時間與格式版本，日後登入時可直接匯入。
- **開始做帳號的條件**：流量統計顯示有穩定回訪，或使用者反映需要跨裝置。

## D25. 研究所入學試題可完整收錄

- **決策（2027-01）**：放寬 D2。官方已公開的研究所入學試題可完整收錄，不需逐校索取授權；仍須附來源，且只收官方公開者。
- **理由**：著作權法第 9 條第 1 項第 5 款規定，依法令舉行的各類考試試題不得為著作權標的。有律師文章引述內政部 83 年函釋（台(83)內著字第 8382989 號），列舉研究所入學考試屬於此類。
- **未確認**：該函釋只見於轉引，尚未取得原文；也未找到針對大學自行招生考試的近年函釋。應向智慧財產局確認，結果補記於此。
- **不在放寬範圍**：詳解（不屬試題，仍受保護）、試題中引用的第三方文章，以及各校網站的使用條款。
