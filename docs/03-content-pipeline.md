# 內容格式與流程

本文說明題目、招生、報名統計與師資的檔案格式，以及內容如何檢查並同步到網站，供整理內容或修改同步工具的人閱讀。

## 原則

檔案是**真相層**（git、可審查），PostgreSQL 是**服務層**。只有單向同步：檔案 → DB。

**repo 分離（合規關鍵）**：程式碼公開，題庫內容（含官方題幹）放在獨立私有 repo `ProGrads-content`。公開 repo 若含全文題目與 PDF 等同公開散布，而[完整收錄的依據](06-decisions.md)（決策 D25）仍有未確認處，所以內容維持私有。不用 git submodule，讓程式貢獻者不需要內容 repo 的權限。

`tools/content-sync` 以環境變數 `CONTENT_DIR` 找到內容目錄。

## 三層內容版本（溯源鏈）

`官方來源(source_url) → Tier0 raw → Tier1 結構化單題 → Tier2 結構化解答`

| 層    | 內容                     | 位置                              | 版權敏感度       |
| ----- | ------------------------ | --------------------------------- | ---------------- |
| Tier0 | 官方原始整卷（PDF/掃描） | content repo，Git LFS；永不進 DB  | 最高（逐字整卷） |
| Tier1 | 每一題的題幹與選項       | content repo，markdown            | 中               |
| Tier2 | AI 標準解答與知識點延伸  | 與 Tier1 同一個 markdown 檔的區塊 | 低（原創）       |

## 目錄結構

```text
ProGrads-content/
  sources/<school>.yml                                  # 官方入口、取得紀錄與候選版本
  paper-originals/<year>/<school>/[<season>/]<id>.pdf     # 校方原檔，可涵蓋多卷
  official-after-solving/<year>/<school>/[<season>/]{answer,objection}-<id>.pdf
  minimum-scores/<year>/<school>/[<season>/]<id>.pdf
  raw/<school>/<year>/<paper>.pdf                       # Tier0 整卷（LFS）
  questions/<school>/<year>/<paper>/<qNN>.md            # Tier1/2 單題＋解答
  admissions/<year>/<school>/[<season>/]{prospectus.pdf,schedule.pdf,schedule.yml,departments.yml}
  admission-stats/<year>/<school>/[<season>/]{registration.pdf,registration.yml}
  admission-stats/<year>/<school>/result.yml            # 台聯大單科錄取標準與級分參數，或四科筆試總分
  faculty/<school>/<dept>.yml
```

- 路徑段用 **slug**；`<paper>` 是整張卷的 slug（合科卷一個 slug，含卷別如 `dsa-a`），也是**去重單位**：多系所共用的同一份卷只存一份。
- **儲存軸只到「對卷單一從屬」的維度**（校／年／卷）。`track`、`department`、`group` 對共用卷是 M:N，不進路徑；系所由題目 frontmatter `departments` 帶入。
- `<season>` 段就是 `admission_type` 字面值：`exam` 為預設、省略；`recommended`（推甄）、`in_service`（在職）才加段，依[決策 D22](06-decisions.md)。
- 跨校聯招卷（台聯大）依[共用聯招卷](../tools/content-sync/PROMPT-questions.md#共用聯招卷跨校如台聯大)的規則存放。

### Slug 命名慣例

- **有公認縮寫者用縮寫**：學校 `ntu / nthu / nycu`、系所 `csie / im / mis`、科目 `ds / algo / os / co / la / dm / db`。
- **其餘用全字 kebab-case**：`science-engineering`、`env-eng`。
- slug 是**穩定鍵**，顯示名另存。對照表只有 seed（`seed/{taxonomy,schools}.seed.ts`）這一份；內容檔只引用 slug，不存在即報錯，不另建對照表。

## 官方來源與版本

每校在私有 repo 使用一份 `sources/<school>.yml`，台聯大聯招用 `ust.yml`。先用[來源指令](../tools/README.md#取得官方來源)檢查缺件及官網異動。清單與 PDF 都留在私有 repo，資料庫同步只讀原有的內容檔。

```yaml
school: ntu
pages:
  departments:
    url: https://exam.aca.ntu.edu.tw/grab/Brochure/detail
    verified: true
files:
  - year: 2027
    kind: department
    id: "905"
    page: departments
    url: https://exam.aca.ntu.edu.tw/grab/Brochure/116/905.pdf
    verified: true
```

- `pages` 登記發布頁。確認校方公開入口後才設 `verified: true`。遇到封鎖，在 `blocked` 填原因，工具會停止存取該入口。若公告指向另一個主機，核實後才把完整主機名稱（含非預設連接埠）列入該入口的 `hosts`。只登記公開 HTTPS 網址，不放帳密或暫時授權連結。
- `files` 每筆對應一個預期檔案，用西元學年 `year`、管道 `season`、類別 `kind` 和必要的 `id` 定位。以 `page` 引用入口，填直連 `url` 或唯一的連結文字 `label`。確認年度、管道與類別後才將該筆 `verified` 設為 `true`。入口和檔案都確認後才可自動下載。此標記只表示來源已核對，與解答複查無關。
- `due` 是台北時間的預定檢查日（`YYYY-MM-DD`）。同類有多個檔案時各填一筆，`id` 用穩定的英數字、連字號或底線，數字代碼加引號。`pending` 表示只知道要查哪一類，取得前要改為實際識別碼。維護者的補充資訊應放在支援的欄位，指令重寫清單時不保留 YAML 註解。
- `current` 和 `candidate` 記錄相對路徑、SHA-256、位元組數、頁數、取得方式、發布頁、實際網址與取得時間。手動匯入記錄匯入時間。盤點舊檔用 `method: local`，原始時間及網址未知時省略。重新取得相同內容可補上本次取得紀錄。
- 異動時先在同目錄保存 `<檔名>.candidate-<SHA-256>.pdf`。接受新版前會核對兩份檔案及 Git `HEAD` 的舊版 LFS 指標。接受後保留 `previous_sha256`，舊版由 Git LFS 歷史追溯。需重新核對引用此檔的內容，指令不會改寫既有招生或題目資料。

| 類別                                   | 保存方式                                                                                                             |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `prospectus`、`schedule`、`exam-slots` | 招生目錄下的同名 PDF                                                                                                 |
| `department`、`index`                  | 招生目錄下的 `departments/<id>.pdf`、`departments/index.pdf`                                                         |
| `registration`                         | 報名統計目錄的 `registration.pdf`                                                                                    |
| `paper`                                | 校方原檔放 `paper-originals/`，以 `papers` 列出對應的多個卷 slug。拆卷後才放 `raw/`                                  |
| `answer`、`objection`                  | 官方答案及疑義結果只放 `official-after-solving/`。必須先完成本站解答，才可開啟比對。不得加入解題輸入、題目或考卷目錄 |
| `minimum`                              | 最低錄取分數原檔放 `minimum-scores/`                                                                                 |

## 身分與命名（id 策略）

- `question_id` 寫在 frontmatter，**是唯一的 upsert 鍵，發布後不可變**（被解答、URL、SEO 引用）。
- 由路徑推導：`<school>-<year>-<paper>-<qNN>`（`ntu-2025-dsa-q03`；含卷別 `ntu-2021-dsa-a-q01`；子題 `q03a` / `q03b`）。
- 驗證會檢查 id 與路徑一致，用來抓放錯位置的檔案。

## 題目檔格式（單檔：frontmatter + 區塊）

```markdown
---
question_id: ntu-2025-dsa-q03
exam_subject: 資料結構與演算法 # 卷的顯示名
exam_minutes: 100 # 選填；整卷限時（分），供整卷測驗倒數
subjects: [algo] # 單科練習標記，用 slug
departments: [csie, mmng] # 考此卷的系所 slug（共用卷列多系）
question_type: mc # mc | essay | calc | proof | cloze | listening
points: 10 # 選填；該題配分
scoring: single # 選填，限 mc，依卷面填 single、multiple 或 per_option
deduction: 1 # 選填，答錯一題或錯判一個選項扣幾分
group: passage-a # 選填；共用同一篇文章的題組
source_url: https://example.ntu.edu.tw/exam/...
license_status: school_official # national_exam | school_official
knowledge_points: [動態規劃, 最短路徑] # 自由文字，僅供人閱讀
knowledge_point_slugs: [dynamic-programming-general] # 受控詞彙，寫入 DB；該科尚無詞彙表則留 []
# --- 解答 metadata（Tier2）---
model_used: claude-opus-4-8
confidence: high # high | medium | low
review_status: ai_generated # 四態語意見 04-ai-pipeline.md
---

## 題組篇章

（選填；題組共用文章，只放在該組第一題）

## 題目

（官方公開題幹；支援 LaTeX 與程式碼）

## 選項

- (A) ...
- (B) ...

## 答案

B

## 標準解答

（Claude 離線生成）

## 知識點延伸

（關聯觀念與易錯點）
```

只接受範例中的六種二級標題：`## 題組篇章`、`## 題目`、`## 選項`、`## 答案`、`## 標準解答`、`## 知識點延伸`。每種至多一次，程式碼圍欄內的標題視為原文。題幹不可空白，共用條件只放題組首題的篇章。選擇題須有可解析的選項和答案，選項可跨行，標籤不可重複，答案只能引用已有標籤。選擇題確定沒有正確選項時，答案寫 `無`，且須設 `review_status: flagged`。非選擇題省略選項與答案。

同卷題序不得重複，`source_url` 和 `exam_minutes` 須一致，整卷省略限時會清除舊限時。來源空白或內文提到官方答案時，驗證會警告以供查核。

### 整卷計分

選擇題可用 `scoring` 指定作答和計分方式。`scoring` 與 `deduction` 同步至 `Question.metadata`，單題與整卷 API 都會傳回。省略 `scoring` 時沿用既有的單複選判斷，答案全對才得分。

- `single` 限選一項，答對得全分。可填 `deduction` 表示答錯一題扣幾分。
- `multiple` 允許複選，全對才得分。
- `per_option` 允許複選，各選項均分。選對或正確略過各得一份，`deduction` 表示每錯判一項扣幾分。不倒扣時，頁面會說明原卷若沒有列明各選項配分，均分就是模擬值。

`deduction` 為正數，須有 `points`，省略時不倒扣。每道選擇題都填了 `scoring`，頁面才會說答錯不倒扣，否則提醒規則尚未登錄完整、分數可能偏高；沒有選擇題的考卷兩者都不顯示。倒扣題整題空白固定為零分，已作答的單題可為負分。

全卷都有 `points` 時，已得分為自動批改與讀者自評的合計。答案有爭議、信心不足及非選擇題留待自評，自評範圍從該題最低分到滿分。最低分通常為零，單選倒扣題為負的倒扣分，逐選項倒扣題按所有選項判錯計算。清空自評即恢復待評。上下限分別加總，最後才將整卷兩端各自限制在零分以上。任一題缺少配分時，只列全對題數與可自動批改題數，不換算分數。

欄位契約是 `packages/shared/src/content.ts`，萃取方法依[題目萃取規格](../tools/content-sync/PROMPT-questions.md)。

## 合規與顯示閘門

- 每檔必含 `license_status`（`unknown` 不得入庫）與 `source_url`。來源待查時填 `""`，網站就不顯示來源連結；待補項目列於[已知不足](09-roadmap.md#已知不足)。
- 網站公開 Tier1 題目與 Tier2 解答；Tier0 原始 PDF 不提供下載，只連到官方來源。收錄範圍依[內容政策](00-product.md#內容政策)。

## 驗證與同步

執行前需先[建立開發環境](../CONTRIBUTING.md#建立開發環境)，各項檢查的指令列於[驗證閘門](../tools/content-sync/EXTRACTION.md#驗證閘門)。

**驗證**不需要 DB，檢查 Zod 契約、路徑與內容一致、seed slug 存在。兩個 repo 的 CI 都會跑：推送內容時由 content repo 的 `validate.yml` 檢查；修改契約或驗證程式時由本 repo 的 `content.yml` 檢查既有內容是否仍相容。契約與內容要一起改時，先推本 repo 再推內容；期間 `content.yml` 會失敗，推完內容後重跑即可，不影響前端上線。

**同步**以 `pnpm sync` 執行，逐檔 transaction。正式環境由[發布流程](../deploy/README.md#發布)執行。各類內容的行為如下：

| 內容                                  | 同步行為                                                                    |
| ------------------------------------- | --------------------------------------------------------------------------- |
| `questions/**.md`                     | upsert `Exam` → `ExamSubject` → `Question`，重建選項、科目、知識點與解答    |
| `admissions/**/schedule.yml`          | upsert `AdmissionSeason`，重建校級事件與節次時間表                          |
| `admissions/**/departments.yml`       | upsert `AdmissionGroup` 與 `AdmissionRound`，重建考科                       |
| `admission-stats/**/registration.yml` | 對照既有組別，回填 `AdmissionRound.applicants`                              |
| `admission-stats/**/result.yml`       | 更新或清除 `AdmissionRound.metadata.result` 或 `Exam.metadata.writtenTotal` |
| `faculty/**.yml`                      | upsert `FacultyMember`，重建論文與學歷，並移除檔中已不列的成員              |

- 題目同步完後重算每張卷的科目組成與採用系所，兩者都是該卷所有題目的聯集。
- **參照資料**（分類、科目、學校、系所、知識點）由 seed 管理；同步只解析、不建立，缺少時報錯。
- 重跑結果相同（冪等）。除下述錄取標準外，刪除檔案後需明確執行 `pnpm sync:prune` 才會清理對應資料，且只清理帶 `metadata.sourcePath` 的資料。

**規劃用報告**（唯讀、免 DB）：`report-questions`、`report-admissions`、`report-admission-stats`、`report-coverage`（師資）、`report-trends`，皆以 `pnpm --filter @prograds/content-sync <指令> <目錄>` 執行，用來決定補件順序。本機網頁版見 `/coverage`。

## 招生資料（admissions）

招生簡章是「**一校一年一管道一份**、跨全系所」的文件，與考卷顆粒度不同，所以獨立成樹、以 `年/校/管道` 為軸；系所與組別寫在檔案內容，不進路徑。

簡章尚未公告時，可先依學校單獨公布的日程表（`schedule.pdf`）建立 `schedule.yml`，簡章公告後再核對。

一份簡章切成兩個檔，因為兩部分的抽取難度不同，且可各自先完成：

- **`schedule.yml`（區 A）**：校級日程、費用與筆試時間表。多為乾淨的數字與日期。
- **`departments.yml`（區 B）**：各系所組明細。中文密集表格，需轉成圖片以視覺模型讀取。

契約：`packages/shared/src/admission-content.ts`。萃取規格：[PROMPT-admissions.md](../tools/content-sync/PROMPT-admissions.md)。

### 組別識別與同步

同校同系所的 `code` 跨年穩定，同一份檔案內不可重複。甲乙丙用 `a`、`b`、`c`，具名組別用固定短碼，每系所至多一組可用 `""`。校方當年度代碼另存 `admission_code`。考科只列在各組的 `papers`，組別 `note` 存入該年度的 `AdmissionRound.metadata.note`，不公開顯示。

每份 `departments.yml` 是該招生季的完整清單。同步完該檔後，只清除同校、同年、同管道且 `metadata.sourcePath` 指向該檔的未列梯次，再移除其中已無任何梯次的組別。保留的梯次沿用報名數。移除梯次會一併移除其一般生、在職生報名數，改碼不搬移舊數字。改碼時須核對同季 `registration.yml` 的 `dept`、`code`，由後續統計同步回填可對應的列。

### 三層擁有者

```text
①招生季（校 × 年 × 管道）   → schedule.yml      報名起訖、報名費與減免、公告日、放榜梯次
②科目節次時間表（校級）     → schedule.yml      第幾節、日期時間
③組級明細（系所 × 組 × 年） → departments.yml   招生代碼、名額、身分別、採計 %、面試日、同分參酌、放榜梯次
```

- **考試時間掛科目/節次（校級），不掛組**：筆試時間表全校共用，系所頁只列佔分。例外是**面試時間**，掛在組。
- **同校跨年版面穩定、跨校版面不同但語意相同**：schema 不分校，讀取方式一校摸索一次、之後每年沿用。
- 簡章的 `quota` 是名額下限，依[決策 D20](06-decisions.md)。

### 聯招（台聯大）

台灣聯合大學系統（中央／陽明交通／清華／政治）一次報名、一次筆試、選填多校志願，電機類影響本專案。目前做法是**各校各自一份**：聯招組別寫進各成員校的 `departments.yml`，共用考卷複製到各校路徑並加 `-ust` 後綴。不建立跨校的聯盟實體；原始簡章存 `admissions/<year>/ust/`。

## 報名統計資料（admission-stats）

官方「報名人數統計表」，與 `admissions/` 同軸。它只回填既有組別的報名數字，不建立新組別。

- 以（系所 slug, 組別 code）對照已由 `departments.yml` 建立的組別。一般生寫入 `applicants`，在職生另存 `metadata.applicantsInService`，避免互相覆蓋。
- 聯招代碼與對照不到的列**跳過並計入 unmatched**，不猜測也不報錯，因為統計表可能早於簡章整理完成。
- 契約：`packages/shared/src/admission-stats-content.ts`。萃取規格：[PROMPT-registration.md](../tools/content-sync/PROMPT-registration.md)。

### 台聯大單科錄取標準

整卷交卷後，只有配分完整、能由該卷單獨計算總分的組別才顯示對照。比對同校、同學年、同系所的一般生考試入學梯次，限純筆試、筆試占 100%、只有一個占 100% 的考科。選考科目共用同一欄，不將兩卷相加。

1. 在成員校的 `departments.yml`，於該考科填入 `weight: 100` 與 `ust_options: { "3002": ds-ust, "3004": null }`。鍵為官方考科代碼，值為實體卷 slug，尚未收卷時填 `null`。同一卷不可對應兩個代碼。同步時寫入 `AdmissionRoundPaper.metadata.ustOptions`，不從科名或備註推測。
2. 兩份官方 PDF 以 `minimum` 登記在 `sources/ust.yml`，存入 `minimum-scores/<year>/ust/`。由頁面影像核對班組及考科代碼，分別將錄取標準與參數表的官方網址填入成員校 `result.yml` 的 `source_url` 和 `parameters_url`。
3. `result.yml` 的 `school`、`year` 與路徑一致。`rows` 每列填 `dept`、`code`、`official_code` 和已公布的正取、備取最低級分（`regular`、`waitlist`）。`subjects` 以官方考科代碼為鍵，各填截尾平均 `a0`、截尾後最高分 `h0`、換算係數 `b1`、非零卷數 `nonzero`、單端扣除卷數 `trimmed`。未公布的門檻省略，不補零。

結果同步以所有 `result.yml` 為完整清單，在同一筆交易中比對既有梯次及官方班組代碼。移除欄位、列或整檔，下一次一般同步就會清除對應結果。簡章重建考科時保留梯次結果，結果同步不改簡章或報名資料。

整卷 API 的 `standings` 只傳回符合條件的組別和該卷參數。原始零分維持零分，其餘以 `50 + (原始分數 − a0) × b1` 四捨五入至小數一位，限制在 0.1 至 100。得分範圍兩端分別比較。整題計分且配分為整數的選擇卷，以各題配分能組成的最低達線分數為原始分數門檻。

只有原始分數下限嚴格高於 `h0` 時，才可說至少高於 `nonzero − trimmed` 份非零分考卷。比例以全部非零卷為分母，向下取至小數一位。這是當年試卷的比較下限，無法預測錄取。

### 四科筆試總分

未完整收錄招生年度時，只在 `admission-stats/<year>/<school>/result.yml` 填一組筆試總分，避免用單一系所的 `departments.yml` 新增招生年度與涵蓋率。這個格式和台聯大格式擇一。

- 填入 `school`、`year`、簡章連結 `prospectus_url`、簡章所組代碼 `admission_code`。在 `papers` 列出四個不同的實體卷 `slug` 和原始分數的採計倍率 `factor`，例如英文採計一成填 `0.1`，其餘全額填 `1`。
- 填入錄取表連結 `source_url`。在 `rows` 填一列系所 `dept`、表列代碼 `official_code`、含身分別的組名 `name` 與最低錄取總分 `regular`。兩份官方代碼須相同，四卷都須屬於同校、同年、同系所且有完整配分。
- 同步時依本次匯入的考卷取得識別碼、名稱和滿分，將規則寫入 `Exam.metadata.writtenTotal`。移除最低分、該列或整個結果檔後再同步即清除。整卷 API 只在列出的考卷回傳 `writtenTotal`，共用卷只顯示指定組別的最低分。

交卷或修改自評時，瀏覽器依學校、學年、所組與考卷更新最近一次的分數上下限、滿分和時間，不保存答案。忽略格式錯誤、超出範圍或滿分不符的紀錄。可一次清除該組成績。瀏覽器無法儲存時，當次成績仍可在頁面上對照。

每科上下限各乘採計倍率再分別相加。尚未做完時，用最低錄取總分分別減去已完成的上限與下限，負值以零計，並列出剩餘採計滿分。四卷齊全後，下限達線才顯示「達到」，只有上限達線時顯示「可能達到」，其餘顯示差距。不推算排名或錄取機率。

## 師資資料（faculty）

各系所「專任師資」頁的快照，一系所一檔，以 `校/系所` 為軸，不分年份。

- **`name`（中文姓名）是系內身分鍵**；同一人可出現在多個系所的名冊。
- **檔案即完整名冊**：每次同步會移除檔中已不列的成員。
- 契約：`packages/shared/src/faculty-content.ts`。萃取規格與合聘標記：[PROMPT-faculty.md](../tools/content-sync/PROMPT-faculty.md)。

## raw 與 blob 儲存（規劃中）

目前 PDF 以 Git LFS 存放，規模夠用。規模變大後遷到 S3 相容的 blob store（公開階段用 Cloudflare R2）：以檔案 `sha256` 當鍵，DB 只存 `Asset` 參照列，下載走依 `license_status` 控管的 API。

整卷答案匯出同屬規劃：由 `Question.order` 即時組合，不另存實體以免內容不一致，產生後快取到同一個 blob store。
