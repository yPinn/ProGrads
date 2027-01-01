# ProGrads 文件

台灣研究所「備考作戰中心」：考古題整理 + AI 解題 + 各校報名情報。
本資料夾存放長期的規格與決策。操作規範在 [CONTRIBUTING.md](../CONTRIBUTING.md)，AI 工具規則在 [AGENTS.md](../AGENTS.md)。

## 目錄

| 文件                                             | 內容                                                          |
| ------------------------------------------------ | ------------------------------------------------------------- |
| [00-product.md](00-product.md)                   | 產品定位、合規內容政策、功能模組與優先級                      |
| [01-architecture.md](01-architecture.md)         | 部署拓樸、渲染策略、後端分層、技術配套                        |
| [02-data-model.md](02-data-model.md)             | 分類體系、雙軸資料模型、招生組別、停用資料表                  |
| [03-content-pipeline.md](03-content-pipeline.md) | 內容檔格式（題目／招生／師資）、參照解析、驗證與同步流程      |
| [04-ai-pipeline.md](04-ai-pipeline.md)           | 離線解答流程、複查狀態、線上追問的設計要求                    |
| [05-api-conventions.md](05-api-conventions.md)   | REST 慣例、Zod 契約、錯誤格式、限流                           |
| [06-decisions.md](06-decisions.md)               | 決策紀錄（ADR）：每個重大選型的理由                           |
| [08-design-system.md](08-design-system.md)       | 前端設計系統：token 分層、按鈕 intent、icon 登記、eslint 護欄 |
| [09-roadmap.md](09-roadmap.md)                   | MVP 優先順序、延期理由、考科趨勢、技術缺口                    |

## 撰寫慣例

- **單一歸屬**：每個主題只在一處完整說明，其餘文件連結、不重述（歸屬對照見 [06-decisions.md](06-decisions.md) D21）。
- **參考層**（`00`–`05`、`08`）：描述系統現況，程式碼改了才跟著改，可用完整敘述。
- **日誌層**（`06` ADR、`09` roadmap）：描述會被推翻的判斷，條列優先、why 一句話帶過。
- **草稿/未實作功能**：不寫成完整案例，內容精簡或移出正文。
