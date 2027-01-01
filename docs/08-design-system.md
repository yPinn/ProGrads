# 08 — 前端設計系統（UI 規範）

Nuxt UI v4 + Tailwind v4；設計 token 以 `@theme` 定義、經 utility 消費（**token 即 Tailwind class**，非兩套）。視覺真相在 `/styleguide`（dev-only，明暗雙色對照）。

## Token 分層（`app/assets/css/`）

- `main.css`：分層入口，只做 `@import` 排序（tailwindcss → typography plugin → `@nuxt/ui` → tokens → semantic → base → components → schedule-x），順序即 cascade 順序，不放實際規則。
- `tokens.css`（`@theme`）：字級/間距/圓角/容器/動效 → `text-body`、`p-card`、`rounded-card`、`max-w-reading`、`min-h-touch`、`--spacing-nav`（nav 高度單一真相，header 與其下 sticky bar 共用）。**卷/卡/頁層級走 token utility、勿裸數值**；子元件微間距可用原生 Tailwind。圓角全站只有一種，`rounded-md`／`rounded-lg` 也指向 `--radius-card`。
- `semantic.css`：色彩角色 `--ui-*`（`bg-default`/`text-muted`/`text-dimmed`…），light=`:root`、dark=`.dark`；`text-dimmed` 僅在基底 `bg`／抬升的 `card` 上達 WCAG AA（4.70:1／5.17:1），recessed 的 `bg-muted`/`bg-elevated`/`bg-accented` 上不達標（4.13:1 light／2.36:1 dark）——該用 `text`/`text-muted`（詳見 DESIGN.md Do's and Don'ts）。`--board*` 為黑板面。
- `base.css`：全域元素 + a11y（reduce-motion、隱藏捲軸、按鈕 `select-none` + iOS `tap-highlight`/`touch-action`）。
- `components.css`：跨頁共用 class（`.focus-ring`、頁面轉場 `.page-*`/`.fade-*`）與共用表面（`.board`，因為要套進 `<MDC>` render 出的根節點，component-scoped style 碰不到）；也放 `@tailwindcss/typography` 的 `.prose` 色彩映射（unlayered，覆蓋 plugin 預設色，接到 `--ui-*`）。
- `schedule-x.css`：月曆外觀，以及各招生階段的事件色（`--schedule-*`，隨明暗切換）。
- `app/app.config.ts`：Nuxt UI 元件的全站預設（觸控高度、標籤字級）。**新增字級、圓角或間距 token 時，要同步登記到這裡的 `twMergeConfig`**，否則 class 傳進 Nuxt UI 元件時會被當成衝突而丟掉。
- 色值的真相來源是 `design/tokens.json`，CSS 為手動鏡像；改色流程見 [apps/web/design/README.md](../apps/web/design/README.md)。

## 元件分層（`app/components/`）

單層目錄（無 `ui/`/`layout/` 子資料夾），靠命名 + 下方護欄規則分層，不靠資料夾：

1. **基層** — 直接包裝 Nuxt UI 原生元件或裸 HTML，吃 token，不含業務邏輯：
   `AppBadge`、`AppBoard`、`AppButton`、`AppCard`、`AppLink`、`AppList`/`AppListRow`、`AppPage`、`AppSegmented`、`AppSelectMenu`、`IconButton`、`SectionHeading`。
   `AppButton`/`IconButton` 是護欄規則（見下）**唯一**允許碰觸 `<UButton>` 的兩個元件——這是「基層」在本專案唯一有 lint 強制力的定義，不是「有沒有 `App` 前綴」（`IconButton` 無前綴但同屬此層）。
2. **跨頁共用樣式** — 不綁定特定資料型別，被多個 feature 頁面共用：
   `ColorModeToggle`、`DepartmentList`、`EmptyState`、`ErrorState`、`ErrorReportDialog`、`GlobalFetchingBar`、`PageHeader`、`QuestionPassage`、`QueryState`、`RenderBoundary`。
3. **領域元件** — props 型別綁定特定資料模型，只服務對應頁面：
   `FacultyMemberCard`（`FacultyMemberWithDepartment`）、`PaperCard`（`PaperSummary`）、`ScheduleCalendar`、`TrendMatrix`、`BrowseStart`、`HomeQuestionPreview`。
4. **開發工具** — 只在開發環境頁面（`/styleguide`、`/coverage`）出現：
   `StyleguideGallery`、`TokenSwatch`、`CoverageYearHeader`。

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
- **`<AppSelectMenu>`**：可搜尋的下拉選單；`v-model`+`items`（`{ label, value }`，見 `utils/select.ts`）+`label`，搜尋同時比對名稱與 slug。選項少、不需搜尋時用 `<USelect>`。
- **`<SectionHeading>`**：頁面標題以下的明體標題，`as` 選 `h2`（預設）或 `h3`。明體只有一種字重，不要另外加粗。

## 標籤：intent 階層（`utils/badge-intents.ts`）

使用端只選 **intent + size**，不碰 color/variant，與 Button 同構：

| intent  | 映射              | 用途                                                   |
| ------- | ----------------- | ------------------------------------------------------ |
| `tag`   | neutral / outline | 分類／主題標籤（考科、研究領域）；帶 `to` 時為可點導覽 |
| `meta`  | neutral / subtle  | 中性中繼標記（題型、審核狀態、事件類型）               |
| `count` | primary / soft    | 分數／強調數量                                         |

- size 正交：`sm/md/lg`（預設 md）；`intent` 預設 `tag`。
- **`<AppBadge>`**：`intent`+`size`+`to` 為 props，其餘穿透 UBadge；`to` 有值時走 NuxtLink，自帶 focus-ring + hover 底色。
- **不開放** `success`/`warning`/`error`/`info` 作為 badge 色：那組是 dot/ring/icon 用的高亮筆標記，當文字色未達 AA（詳見 DESIGN.md Do's and Don'ts）。`/styleguide` 的全色階展示是刻意的 dev-only 例外，用來對照 Nuxt UI 原生色階，不代表可用組合。

## Icon：語意登記（`utils/icons.ts`）

引用 `icons.back`／`icons.close`…，不寫 `i-lucide-*` 字串。Nuxt UI v4 內建 icon 本即 lucide，與登記表同族（翻頁鍵/箭頭/勾叉自動同調）。

## 護欄（`eslint.config.mjs`）

`App*`／`icons.ts`／styleguide 以外**禁**裸用 `<UButton>`/`<UBadge>`/`<USelectMenu>`/`<NuxtLink>`、帶動態網址的 `<a>`、`i-lucide-*` 字串、`<AppBadge>` 上的 `color`/`variant` → 強制走包裝元件、登記表、intent map，防 ad-hoc 樣式回流。
