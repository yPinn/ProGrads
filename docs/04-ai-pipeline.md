# 04 — AI pipeline

## 雙層架構

- **Claude 離線生成（使用中）**：產生標準解答與知識點，存成 markdown，是唯一的真相來源。由維護者啟動訂閱制工作階段，代理批次處理，理由見 [06-decisions.md](06-decisions.md) D19。
- **Groq 線上追問（規劃中，未實作）**：讀標準解答當依據（grounding），做白話解釋與延伸。未安裝 `groq-sdk`，也沒有 API 端點。
- **不做全站 AI**。若日後重新評估，方向是延伸 Groq 這一層，不改接按量計費的 API。

## 離線生成流程

維護者指定批次，Claude Code 生成，Codex 使用不同模型複查。只從內容檔判斷進度，中斷後重跑清單，限定本批範圍。另查 `flagged` 和 `low`，交由維護者處理。不以排程自動啟動解題。

```text
list-pending      列出缺「## 標準解答」的題目
  → 依 PROMPT-generate.md 生成解答與知識點，寫回 markdown      review_status: ai_generated
list-unreviewed   列出已生成、尚未複查的題目
  → 依 PROMPT-review.md 先獨立解題，再對照答案及完整解析
  → 通過                                                       review_status: ai_reviewed
  → 有疑慮：修正後再次複查，或標記                             review_status: flagged
```

規格：[PROMPT-generate.md](../tools/ai-pipeline/PROMPT-generate.md)、[PROMPT-review.md](../tools/ai-pipeline/PROMPT-review.md)。兩支清單指令只掃描本地檔案；`src/patch.ts` 負責寫回 frontmatter 與區塊。

### `review_status` 語意

| 值               | 意義                                         |
| ---------------- | -------------------------------------------- |
| `ai_generated`   | 剛生成，未複查                               |
| `ai_reviewed`    | 不同模型獨立解題並核對解析通過，未經真人簽核 |
| `human_verified` | 真人正式簽核；**不得由 AI 複查自動設定**     |
| `flagged`        | 有疑慮                                       |

徽章代表「人看過」，不是「品質夠好」，所以 `human_verified` 嚴格保留給真人。

## 品質與信任

- 全站標示「AI 生成解析，僅供參考」，並提供錯誤回報。
- 數理題必須驗算；計算量大的題目用 `tools/exam-solvers` 留下可重現的驗證。
- 新卷須逐題完成生成及複查才交付同步。`confidence: low` 的題目需人工複查後才能當標準答案。
- 整卷測驗保留 `review_status: flagged` 或 `confidence: low` 的選擇題與解析，標明爭議，不判對錯，也不列入已答、未答、總分或得分。

## 成本

離線生成只在新增題目、改題或修正錯誤時發生。線上以快取重用標準解答為主；即時追問需 BYOK（使用者自備金鑰）或嚴格限流。

## 線上追問的設計要求（未實作）

實作時必須遵守：

- **結論鎖死**：標準解答是唯一權威。模型只能解釋、延伸、回答追問；認為解答有誤時只能標記疑慮，不得改寫結論。這是避免較弱的線上模型污染解答的前提。
- **依據順序**：標準解答 → 知識點 → 題目本身 → 模型的通用知識。
- **自我查核放在同一次呼叫**，不另外呼叫第二次，以節省免費額度。
- **保守語氣**：未複查或信心為 low／medium 時提醒使用者；`flagged` 的題目引導至官方公告或錯誤回報。
- **範圍**：只回答與這一題相關的問題；預設繁體中文。

前置缺口：

- `QuestionDetailSchema`（`packages/shared`）尚未提供知識點，需先補上才能放進 prompt。
- 必須先有登入或 BYOK（見 [09-roadmap.md](09-roadmap.md)「延後，不是取消」）。模型選擇與額度於實作時重新查證。

> 完整的 system prompt 草稿可在 git 歷史取得：`git show 81d7a3c:docs/04-ai-pipeline.md`。
