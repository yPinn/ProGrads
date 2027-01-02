# 設計系統

本文說明網頁的色彩、文字與元件規範，供修改前端畫面的開發者閱讀。

Nuxt UI v4 + Tailwind v4；設計 token 以 `@theme` 定義、經 utility 消費（**token 即 Tailwind class**，非兩套）。視覺真相在 `/styleguide`（dev-only，明暗雙色對照）。

## Token 分層（`app/assets/css/`）

- `main.css`：分層入口，只做 `@import` 排序（tailwindcss → typography plugin → `@nuxt/ui` → tokens → semantic → base → components → schedule），順序即 cascade 順序，不放實際規則。
- `tokens.css`（`@theme`）：字級/間距/圓角/容器/動效 → `text-body`、`p-card`、`rounded-card`、`max-w-reading`、`min-h-touch`、`--spacing-nav`（nav 高度單一真相，header 與其下 sticky bar 共用）。**卷/卡/頁層級走 token utility、勿裸數值**；子元件微間距可用原生 Tailwind。圓角全站只有一種，`rounded-md`／`rounded-lg` 也指向 `--radius-card`。
- `semantic.css`：色彩角色 `--ui-*`（`bg-default`/`text-muted`/`text-dimmed`…），light=`:root`、dark=`.dark`；`text-dimmed` 僅在基底 `bg`／抬升的 `card` 上達 WCAG AA（4.96:1／5.88:1），在更深的 `bg-elevated`/`bg-accented` 上不達標（4.22:1 light／4.01:1 dark）——該用 `text`/`text-muted`。`--board*` 為黑板面。
- `base.css`：全域元素 + a11y（reduce-motion、隱藏捲軸、按鈕與導覽 `select-none` + iOS `tap-highlight`/`touch-action`）。
- `components.css`：跨頁共用 class（`.focus-ring`、`.marker` 螢光筆、`.pen` 筆跡、頁面轉場 `.page-*`/`.fade-*`）；也放 `@tailwindcss/typography` 的 `.prose` 色彩映射（unlayered，覆蓋 plugin 預設色，接到 `--ui-*`）。
- `schedule.css`：各招生階段的日程色（`--schedule-*`，隨明暗切換，清單與月曆共用）。
- `app/app.config.ts`：Nuxt UI 元件的全站預設（觸控高度、標籤字級）。**新增字級、圓角或間距 token 時，要同步登記到這裡的 `twMergeConfig`**，否則 class 傳進 Nuxt UI 元件時會被當成衝突而丟掉。
- 色值的真相來源是 `design/tokens.json`，CSS 為手動鏡像；修改時依[改色流程](../apps/web/design/README.md)進行。

## 元件分層（`app/components/`）

單層目錄（無 `ui/`/`layout/` 子資料夾），靠命名 + 下方護欄規則分層，不靠資料夾：

1. **基層** — 直接包裝 Nuxt UI 原生元件或裸 HTML，吃 token，不含業務邏輯：
   `AppBadge`、`AppBoard`、`AppButton`、`AppCard`、`AppLink`、`AppList`/`AppListRow`、`AppPage`、`AppSegmented`、`AppSelectMenu`、`IconButton`、`PenCircle`、`PenMark`、`SectionHeading`。
   `AppButton`/`IconButton` 是護欄規則（見下）**唯一**允許碰觸 `<UButton>` 的兩個元件——這是「基層」在本專案唯一有 lint 強制力的定義，不是「有沒有 `App` 前綴」（`IconButton` 無前綴但同屬此層）。
2. **跨頁共用樣式** — 不綁定特定資料型別，被多個 feature 頁面共用：
   `ColorModeToggle`、`DepartmentList`、`EmptyState`、`ErrorState`、`ErrorReportDialog`、`GlobalFetchingBar`、`PageHeader`、`PracticeSubject`、`QuestionAnswer`、`QuestionChoices`、`QuestionPassage`、`QuestionText`、`QueryState`、`RenderBoundary`。
3. **領域元件** — props 型別綁定特定資料模型，只服務對應頁面：
   `AdmissionCompare`／`AdmissionFigureText`（`AdmissionRound`）、`FacultyMemberCard`（`FacultyMemberWithDepartment`）、`PaperCard`（`PaperSummary`）、`ScheduleCalendar`、`TrendMatrix`、`BrowseStart`、`HomeQuestionPreview`、`PhaseBadge`／`ScheduleList`（`AdmissionScheduleItem`）。
4. **開發工具** — 只在開發環境頁面（`/styleguide`、`/coverage`）出現：
   `StyleguideGallery`、`TokenSwatch`、`CoverageYearHeader`。

## 題目、解析與筆跡

畫面取自教室：黑板只寫題目，要讀很久的內容放在紙上，批改用筆。

| 元件                | 用途                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------- |
| `<AppBoard>`        | 黑板。`value` 放題幹，`header` 插槽放出處。只放題目，解析不上黑板                       |
| `<QuestionPassage>` | 紙本。題組文章，以及估計超過 15 行的長題幹（`utils/question-stem.ts` 的 `fitsBoard`）   |
| `<QuestionText>`    | 題目類 Markdown 的唯一入口，依 `kind` 決定字級，並由 `utils/question-structure.ts` 分段 |
| `<QuestionChoices>` | 選項。內部是原生單選或複選框；`revealed` 後批改，`graded=false` 時只公布答案、不畫記號  |
| `<QuestionAnswer>`  | 解析與審核狀態                                                                          |
| `<PenCircle>`       | 手繪圈。藍色圈出目前所在頁面，紅色圈出正解                                              |
| `<PenMark>`         | 手繪的勾、叉、底線。筆跡都只是輔助，意思要另外用文字寫出                                |

答案有爭議或信心不足的題目不自動批改，整卷交卷後可由讀者自評，判斷集中在 `utils/paper-grading.ts`。

## 字級與程式碼

- 查詢頁標用明體 `text-figure`，24px，1024px 起 28px。首頁保留主視覺標題，法律頁及開發工具用 36px。單題出處與整卷固定頂欄採較緊湊的 14px 和 16px。
- 介面正文用 16px。學校、所別與考科捷徑、題號、整卷入口、密集表格和師資研究領域用 14px，題號保留 44px 格。段號、短註記、整卷計數，以及有完整明細可展開的月曆格用 12px。
- 題幹和紙本長文用 16／18px，分別從 640px 和 1280px 起放大。選項和解析用 15／16px，1024px 起放大。
- 題幹、紙本、選項、解析的程式碼區塊共用深綠底。有語法色時用 `github-dark-default`，純文字用粉筆色。區塊用 15／16px，1024px 起放大，行高 1.6，長行可橫向捲動。題內行內程式碼為周圍字級的 0.95 倍。

## 尺寸分級

版面只在 1024px（`lg`）換一次。以上提供左右兩欄、系所側欄與並排對照；以下是單欄，只留查詢與練題的主要流程，需要寬度的功能（並排對照、招生月曆）直接不提供，不做縮小版，用 `useWideScreen()` 判斷。功能的開關寫在網址裡時，網址保留使用者的選擇，螢幕變寬後自動恢復。

## 招生日程月曆

考生可在月曆上比對各校筆試日期。清單和月曆共用台北日期與四個階段色。藍色筆圈標示今天，框線與底色標示選取或對照的日期。筆試另加粗並列出每所學校，校數只代表當天有筆試的學校數。

日期格、當日明細與螢幕閱讀器依相同順序呈現日程。優先順序為筆試、報名截止與繳件截止（同順位）、放榜、面試、報名開始、初選名單、准考證、報到、帳號開通。同順位保留資料順序。

同日、同類、同為單日或區間起日、迄日的日程合併顯示。報名截止與繳件截止只有在學校完全相同時合併。跨日筆試每天列出，其他區間用「起」「迄」和中間的細線連接。

日程名稱只在頓號後或空格處換行。校名依資料順序橫排，正式簡稱不可拆開。缺少簡稱時去掉校名前的「國立」，只有超過格寬的校名才分兩行。單校一定列出校名，多校從兩校起標示校數，同校多梯只算一校。除筆試外，多校名稱放不下時只列校數。未列出的日程以原始筆數計。

選取日期會定位左欄，並在明細中依日程類型逐筆列出完整資料。選取清單日期可回到月曆。鍵盤可用方向鍵移動日期、Home／End 到週首或週末、Page Up／Page Down 換月、Enter 或空白鍵開啟明細、Escape 關閉。螢幕閱讀器可讀取區間、校數與學校全名。

## 文字能否選取

- **內容可以選取與複製**：題目、選項、文章、解析、學校與系所名稱、日期、數字。
- **介面文字不可選取**：導覽、按鈕、標籤、欄位名稱、區塊標題、說明句、黑板與紙本的標頭、筆跡。`nav`、`summary`、`legend`、按鈕、頁首、空狀態與對話框標題已在共用層設定，其他介面文字在寫的地方加 `select-none`。
- 不要對 `label` 全域設定：題目的選項就是 `label`，考生會複製它。錯誤訊息也保持可選取，方便回報。

## 介面文字

只寫使用者當下需要的事，不解釋系統怎麼運作。標題與欄位已經說明用途的頁面不加說明句；`<AppPage>` 的 `description` 只用在開發工具頁。搜尋引擎看的 `useSeoMeta` 說明照寫。「AI 生成，僅供參考」與答案有爭議的提示是產品承諾，不可省略。

同一件事只用一個詞：

| 用             | 不用                 | 備註                                           |
| -------------- | -------------------- | ---------------------------------------------- |
| 考卷           | 試卷、試題           | 整份；單題稱「題目」，不稱「題幹」             |
| 這題、這份考卷 | 本題、此題、本卷     |                                                |
| 題組文章       | 共用篇章             |                                                |
| 解析           | 標準解析、標準解答   | 流程文件裡的「標準解答」指內容檔欄位，不受此限 |
| 面試           | 口試                 | 簡章原文（如同分參酌）照抄                     |
| 學年           | 年度                 |                                                |
| 日程、月曆     | 招生事件、行事曆     |                                                |
| 老師           | 教師                 |                                                |
| 全部           | 所有                 | 篩選選項                                       |
| 重試           | 重新載入             | 載入失敗時的按鈕                               |
| 回報錯誤       | 回報此題錯誤         |                                                |
| 還沒有…        | 尚無、查無、目前沒有 | 本站沒有資料；篩選後沒有結果寫「沒有符合的…」  |
| 未公布、未註明 |                      | 前者是學校還沒公布，後者是簡章沒寫，兩者不混用 |

標點用全形。

## 動畫

- 一次只有一個東西在畫，最長 0.5 秒，結果在動畫結束前就能閱讀。
- 清單不做進場動畫；換頁與內容切換是 120ms 淡入。
- 只用 CSS，系統設定「減少動態效果」時由 `base.css` 統一關閉。

## 按鈕：intent 階層（`utils/button-intents.ts`）

使用端只選 **intent + size**，不碰 color/variant（命名對齊 shadcn 慣例、外觀走本專案 token）：

| intent      | 映射              | 用途               |
| ----------- | ----------------- | ------------------ |
| `primary`   | primary / solid   | 每視圖唯一主動作   |
| `secondary` | neutral / outline | 次要               |
| `ghost`     | neutral / ghost   | 低強度／導覽／icon |
| `danger`    | error / solid     | 破壞性             |
| `link`      | primary / link    | 行內文字連結       |

- size 正交：`sm/md/lg`（預設 md）。滑鼠環境維持緊湊；觸控裝置（`pointer: coarse`）上，按鈕、輸入框、下拉選單與可點標籤自動增高到 44px，頁面不需另外處理。
- **`<AppButton>`**：文字按鈕；`intent`+`size` 為 props，其餘（to/icon/loading/disabled/@click）穿透 UButton。
- **`<IconButton>`**：icon-only；`icon`+`label`（強制 → aria-label）、固定 44px 觸控框、預設 ghost、**無 size**（觸控底線使 sm/md 同大）。
- **`<AppSegmented>`**：多選一的切換群（瀏覽方式、篩選條件）；`v-model`+`options`+`label`（群組的無障礙名稱）。選中為 `primary`，未選為 `secondary`，選項多時自動換行。

## 連結、下拉選單與標題

- **`<AppLink>`**：文字連結。預設用於獨立連結（導覽、返回、看全部），觸控高度 44px；夾在內文或清單裡的連結加 `inline`，改以底線標示。字級與底色由外層決定；`http(s)` 網址自動開新分頁。
- **`<AppSelectMenu>`** 使用 `v-model`、`items` 與 `label`。選項的 `label` 是顯示名稱，`value` 是 slug，另可用 `alias` 提供別名。三者都能搜尋，見 `utils/select.ts`。加 `multiple` 可多選，並附清除鈕。學校以簡稱顯示時，螢幕閱讀器仍可讀取每所已選學校的全名。選項少、不需搜尋時用 `<USelect>`。
- **`<SectionHeading>`**：頁面標題以下的明體標題，`as` 選 `h2`（預設）或 `h3`。明體只有一種字重，不要另外加粗。

## Nuxt UI 元件的預設外觀（`app.config.ts`）

啟用的輸入框、文字區與下拉選單用 `border-control`，邊線對相鄰底色至少 3:1。提示字用 `text-muted`，靜止和滑鼠移過時至少 4.5:1。鍵盤焦點用實色指示，對相鄰底色至少 3:1。

直接使用的 Nuxt UI 元件（`UModal`、`USlideover`、`USelect`、`UFormField`、`UAlert`、通知）不在頁面上個別調外觀，一律改 `app.config.ts`：

- **浮起來的都用卡片底色**：下拉選單、對話框、側邊與底部面板、通知。元件庫預設是較暗的頁面底色，蓋在卡片上會像凹進去。
- **狀態色不當文字色**：提示框的文字用墨色，顏色只出現在底色、邊框與圖示；表單錯誤訊息用 `error-ink`。
- 對話框與面板的標題用明體，與區塊標題一致。
- 載入失敗與區塊當掉都用 `<ErrorState>`，不要另外寫 `UAlert`。

改完到 `/styleguide` 看明暗兩種主題。

## 標籤：intent 階層（`utils/badge-intents.ts`）

使用端只選 **intent + size**，不碰 color/variant，與 Button 同構：

| intent  | 映射              | 用途                                                   |
| ------- | ----------------- | ------------------------------------------------------ |
| `tag`   | neutral / outline | 分類／主題標籤（考科、研究領域）；帶 `to` 時為可點導覽 |
| `meta`  | neutral / subtle  | 中性中繼標記（題型、審核狀態、事件類型）               |
| `count` | primary / soft    | 分數／強調數量                                         |

- size 正交：`sm/md/lg`（預設 md）；`intent` 預設 `tag`。
- **`<AppBadge>`**：`intent`+`size`+`to` 為 props，其餘穿透 UBadge；`to` 有值時走 NuxtLink，自帶 focus-ring + hover 底色。
- **`<PhaseBadge>`**：招生事件標籤，依階段（報名、考試、甄選、放榜）上色，與月曆的色塊相同。
- **不開放** `success`/`warning`/`error`/`info` 作為 badge 色：那組是 dot/ring/icon 用的高亮筆標記，當文字色未達 AA。`/styleguide` 的全色階展示是刻意的 dev-only 例外，用來對照 Nuxt UI 原生色階，不代表可用組合。

## Icon：語意登記（`utils/icons.ts`）

引用 `icons.back`／`icons.close`…，不寫 `i-lucide-*` 字串。Nuxt UI v4 內建 icon 本即 lucide，與登記表同族（翻頁鍵/箭頭/勾叉自動同調）。

## 護欄（`eslint.config.mjs`）

`App*`／`icons.ts`／styleguide 以外**禁**裸用 `<UButton>`/`<UBadge>`/`<USelectMenu>`/`<NuxtLink>`、帶動態網址的 `<a>`、`i-lucide-*` 字串、`<AppBadge>` 上的 `color`/`variant` → 強制走包裝元件、登記表、intent map，防 ad-hoc 樣式回流。
