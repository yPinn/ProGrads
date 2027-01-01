# 分類體系與資料模型

本文說明學校、系所、考科、考卷與題目在資料庫中如何分類與連結，供修改資料結構或查詢功能的開發者閱讀。

## 分類法（參考大碩，3 層）

- L1 大類組 `category`：理工類 / 商管類 / 人文類。
- L2 所別/類組 `program_track`：資工所、電子電機所…／財金所、統計所、企研所、資管所…／傳播所、教育心輔所。
- L3 考科 `subject`：（資工所例）資料結構、演算法、計算機組織、作業系統、線性代數、離散數學。

### 大碩官方完整 L2 類組（實證）

來源：[TKB 通路事業群介紹](https://www.tkb.com.tw/brand/businessGroup/bc)（大碩母集團官方頁）。
作為 `category`/`program_track` seed 的權威依據；命名以大碩原始用語為準，DB 用 `slug`(穩定鍵) + `name`(顯示名) 分離。

- **商管類**：企管所、國企所、經濟所、財金所、統計所、**數學所**、**資管所**、工管所、觀光所、休閒所
- **理工類**：電機所、資工所、機械所、土木所、環工所、材料所、化工所、化學所、生科所、生醫所
- **人文類**：英教所、應外所、中文所、華文所、藝術所、傳播所、心輔所、教育所、政治所、外交所

> **數學所**與**資管所**皆被大碩歸於「商管類」（非理工）→ 印證 `category` 必須資料化、禁止「理工=有程式/數學」的寫死假設。
> 大碩跨頁對同一所有不同命名（如「電機所」vs「電子電機所」、「生科所」vs「生化化學所」）→ 印證 `slug`/`name` 分離為必要。
> 大碩另有「工轉商 / EMBA」跨考路徑，屬課程包而非 L2 類組，暫不入分類軸。

## 關鍵洞見

- **主軸是「類組(track)」不是「學校」**：考生心智 = 先定「我要考資工所」→ 挑學校 → 看考哪幾科。導覽、URL、SEO 以 track 為入口。
- **考科是全域共用題庫**：台大資工、清大資工都考「演算法」→ 同一 subject 匯集各校各年題目；考生要跨校一起練。
- **考科跨類組共用**：線代/離散同屬資工所與電機所；微積分/經濟學橫跨更多 → `subject` ↔ `track` 為 M:N。
- **物理考卷跨系所共用**：台大資工與多媒體所考同一份「資料結構與演算法」「英文」（位元相同）→ 考卷的身分是 `(校,年,管道,卷slug)`、**不含系所**；共用卷只存一份，「哪些系所考此卷」掛 `exam_subject` ↔ `department` M:N。**只有「對卷單一從屬」的維度（校/年）能當儲存層**，subject 與 department 皆 M:N → 退化為標籤（合科卷證明 subject 當不了儲存單位；共用卷證明 department 當不了）。

## 學校與系所名稱

學校保留正式全名（`name`），另記中文簡稱（`shortName`）與研究所招生入口（`admissionsUrl`）。招生入口採用校方跨學年度沿用的 HTTPS 網址。舊版 API 可能省略這兩個欄位，資料尚未補齊時也可能是 `null`。缺少簡稱時沿用全名，缺少網址時省略連結。

各年度共用同一筆系所資料，名稱以最新公告的招生學年度為準。更名後，歷屆考卷與招生資料也沿用新名，網址與內容檔使用的 `slug` 不變。更新名稱、簡稱或招生入口時，在[學校與系所清單](../packages/db/prisma/seed/schools.seed.ts)的對應欄位旁註明校方來源與查核日期。

## 核心模型（雙軸 + 共用題庫）

```text
category (理工/商管/人文)
  └ program_track (資工所/資管所/財金所…)        ← 主導覽軸
                        ⇅ M:N track_subject
subject 【全域共用題庫】(資料結構/演算法/線代/經濟學…)
  └ knowledge_point (tree, 屬 subject)

school └ department (台大資工系) ──歸屬──> program_track (nullable)
            └ admission_group (招生組別: 甲/乙/丙…)  ← 報考單位; 招生方式/名額/考科 掛勾於此
            └ faculty_member (師資, 系內 by name)  ← theses(論文佐證) / degrees(學歷)

school └ exam (school + year + admission_type)  ← 某校某年某管道的考試場次 (不含系所)
            └ exam_subject (物理考卷, slug 唯一, 綁 1..n subject)  ← 合科卷, 去重單位
                  ├ ⇅ M:N exam_subject_department (共用卷被多系所採用)  ← 系所退化為標籤
                  └ question ─┬ exam_subject_id (來源整卷)
                              └ ⇅ M:N question_subject (granular 練習標記)

admission_season (school, year, admission_type)  ← 某校某年某管道的招生季
  ├ admission_season_event   校級事件（報名、筆試、放榜…）
  └ admission_exam_slot      筆試節次時間表
admission_group └ admission_round (組 × 年：名額/代碼/採計%/報名人數)
                     └ admission_round_paper ⇅ subject  ← 該組考科
-- 做帳號時才建：user / attempt(做題記錄) / reminder_subscription（草圖見下，決策 D17）
```

### 身分模型草圖（做帳號時才建，OAuth-only）

依據為[決策 D17 與 D24](06-decisions.md)。僅為預留意圖，**尚未建 model / 跑 migration**；落地時才補。OAuth-only = 不存密碼，只存外部身分對照列。

```text
user                 (id, provider, providerUserId, email?, displayName?, avatarUrl?, createdAt)
                       @@unique([provider, providerUserId])   ← 同一外部身分只一列
  └ attempt          (id, userId, questionId, answer, isCorrect?, durationMs?, createdAt)  ← 做題記錄

reminder_subscription (id, email, scope(school|dept|track), refId, confirmedAt?, unsubscribedAt?, token)
                       ↑ 已延後（06 D9）；獨立於 user，純 email double opt-in（不綁帳號）
```

### 招生組別（admission_group）：報考的真正單位

考生報考的是「**A 校 B 系所的 C 組**」（如台大電子所甲組）；**招生方式、名額、考科都跟「組別」掛勾**，而非系所。因此「組別」既不屬系所層（會逐年變動）也不屬考卷層（考卷只是某組某年的產物），而是**介於兩者的招生實體**：

```text
department (系所, 穩定)
  └ admission_group (招生組別, 穩定身分 = department + code)   ← 招生方式/名額/考科 的掛勾點
        └ (組別 × 年) 的記錄：admission_round（名額、考科、採計 %、面試日、報名人數）
```

**時間性切分（回應「組別/考科逐年變動」）**：

- **穩定身分**（組別存在、代號甲乙丙、名稱）→ `admission_group`。由 `departments.yml` 冪等 upsert（鍵 = department + code），非 seed —— 解耦後題目 content 已不引用組別，組別不再是參照資料，故與逐年事實同源於招生 content（避免第二事實來源）。組別身分跨年穩定，逐年檔重複宣告同一組即冪等。
- **逐年變動的事實**（考科、名額、報名日程、錄取標準）→ 掛在 `(組別 × 年)` 的 `admission_round`，同檔帶入。改考科/補名額 = 新增當年一列，**永不改寫組別身分**。

考卷不帶組別：共用卷橫跨多組，單一外鍵會失真。卷↔系所走 `exam_subject.departments`（M:N，來源是題目 frontmatter `departments` 的聯集）；組別的考科記在 `admission_round_paper`。[報名人數](03-content-pipeline.md#報名統計資料admission-stats)寫入 `admission_round.applicants`，與名額的關係依[決策 D20](06-decisions.md)。

### 已停用、待移除的資料表

以下四張表沒有任何程式讀寫，留待專屬的 drop migration：

| 表                        | 取代者                                                   |
| ------------------------- | -------------------------------------------------------- |
| `admission_schedule`      | `admission_season_event`                                 |
| `admission_stat`          | `admission_round` 的 `quota`／`applicants`               |
| `admission_round_event`   | `admission_season_event`、`admission_round.interview_at` |
| `admission_round_subject` | `admission_round_paper`                                  |

## 例外驗證（資工/資管 壓測後的修正）

1. **合科卷**（台大資工「資料結構與演算法」一卷兩科）：`exam_subject` 可綁多 subject；`question.exam_subject_id`（整卷重現）+ `question_subject` M:N（跨校練單科）。
2. **組別**（電機所甲/乙/丙組考不同科、名額分組）：獨立為 `admission_group`，見上節。
3. **招生管道獨立於筆試**（推甄只有書審+面試、無考古題）：招生資料掛 `admission_season`／`admission_round`，不依賴 `exam`。
4. **未分類系所**：`department.track_id` 可 null + `metadata jsonb`。

## 雙重索引（殺手鐗）

- `question_subject` → 「演算法考古題」跨所有學校一起練（補習班鎖課、阿摩做不深的缺口）。
- `exam_subject` → 「台大資工 2024 整份卷」原樣重現。
- 同一題兩種進入方式，零重複資料。

## 五個擴充槓桿

1. 分類全資料化（category/track/subject/kp 皆資料列，加領域 = INSERT，不改 code）。
2. 題目用 `question_type`（mc/essay/calc/proof/cloze/listening…）驅動渲染與 AI 策略。
3. 每核心表留 `metadata jsonb` 逃生口（核心關聯 + JSONB，**不走 EAV**）。
4. `explanation.answer_type` 讓 AI pipeline 分流（選擇／數值可直接比對；申論需複查）。
5. 後端 feature-sliced；領域特有功能（跑 code、音檔）當 plugin 掛 `question_type`。

## 內容 pipeline 對應的 schema

欄位以 `packages/db/prisma/schema.prisma` 為準，這裡只記設計理由。

### 題目

- **`ExamSubject @@unique([examId, slug])`**：sync 以（場次, 卷 slug）冪等 upsert。鍵用路徑帶入的 slug，不用可能重複的顯示名。
- **`Question.order`**：整卷排序用；`number` 是 `"3"/"3a"/"10"` 這類字串，字典序會錯。
- **解答**：`Explanation.answer_type` 判別選擇／數值／申論；選擇題正解存 `Choice.isCorrect`。
- **知識點**：frontmatter `knowledge_point_slugs` 經 sync 寫入 `QuestionKnowledgePoint`；可用的 slug 由 `seed/knowledge-points.seed.ts` 管理，目前涵蓋 `ds`、`algo`、`english`。舊的自由文字 `knowledge_points` 只存進 `metadata`，不參與統計。
- **`Asset`（規劃中）**：[原始 PDF 遷到 blob store](03-content-pipeline.md#raw-與-blob-儲存規劃中) 後的參照表。

### 招生

資料分屬[三層擁有者](03-content-pipeline.md#三層擁有者)：

- **季** `AdmissionSeason`：報名費與減免、公告日、狀態；校級事件含多梯次放榜。
- **時間表** `AdmissionExamSlot`：**考試時間掛科目/節次（校級共用），不掛組**。
- **組** `AdmissionRound`：官方招生代碼、身分別、各項採計 %、面試日、同分參酌、放榜梯次；考科與單科權重在 `AdmissionRoundPaper`。

### 師資增量

系所師資陣容，來源是[師資資料](03-content-pipeline.md#師資資料faculty) `faculty/<school>/<dept>.yml`：

- **`FacultyMember`**：掛 `Department`（`onDelete: Cascade`），`(departmentId, name)` 為身分＋冪等 upsert 鍵（中文姓名官網必有、較拼音穩定少撞名）。欄位 `slug?`（選填 URL handle，非身分鍵）/`nameEn?`/`title?`（職級）/`lab?`/`homepage?`/`sourceUrl?`/`note?`（行政職等）/`researchAreas String[]`/`displayOrder`/`metadata`。
- **`FacultyThesis`**（論文佐證，無自然鍵 → 整批取代、隨 member cascade 刪）：`title`/`year?`/`role`（`ThesisRole`）/`url?`。`role` 區分 `advised`（指導學生論文，NDLTD）與 `authored`（教授自著，DBLP/OpenAlex）。
- **`FacultyDegree`**（學歷，無自然鍵 → 整批取代）：`level`（`DegreeLevel`）/`institution`（授予校＝資源訊號）/`field?`/`year?`/`order`（顯示序）。最高學歷＝依 `level` 排序最資深者。
- **軸**：師資屬（校,系所）級、非年度循環，故無年份維度（有別於招生的年度軸）；檔即該系所完整 roster，sync 剔除檔中已移除成員。

## 列舉（放 packages/shared，Zod）

- `license_status`：`national_exam | school_official | unknown`
- `admission_type`：`exam | recommended | in_service`（考試入學 / 推甄 / 在職專班）
- `question_type`：`mc | essay | calc | proof | cloze | listening`
- `answer_type`：`single_choice | multi_choice | numeric | essay | proof`
- `review_status`：`ai_generated | ai_reviewed | human_verified | flagged`
- `thesis_role`：`advised | authored`（指導學生論文 / 教授自著）
- `degree_level`：`bachelor | master | phd | other`（學士 / 碩士 / 博士 / 其他）

## 起步資料（資管/資工 + 實際擴及會計所、政大文學院）

- 資工所考科：資料結構、演算法、計算機組織、作業系統、線性代數、離散數學。
- 資管所考科：資訊管理、程式設計、（與資工共用）資料結構/線代、管理學、統計學等（逐校考科組合待補）。
- **會計所**（政大）也已收錄，`business-admin` track 有對應的 `track_subject` 連結；依[決策 D23](06-decisions.md)暫停新增。
- **政大文學院 8 系所**的招生明細已納入 `admissions/2026/nccu/departments.yml`，對應 6 個人文類 track。台灣史所無筆試，因此沒有 `track_subject` 連結，非遺漏。

**`track_subject` 查證方法**：以各校 `departments.yml` 的 `depts[].groups[].papers[].subjects`（簡章實際考科）對照系所所屬 track，取實際考科的聯集，不依補習班分類臆測。共通科目（國文/英文）尤須逐校查證：同一 track 的系所可能完全不同（政大會計所沒有共通科，MBA 則考英文）。
