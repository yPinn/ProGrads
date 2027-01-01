# ProGrads

ProGrads 是台灣研究所考生的備考網站，整理歷屆考古題、提供 AI 撰寫的解答，並彙整各校的招生資訊與師資。網站免費、不放廣告，程式碼公開。

**網站**：<https://prograds.llazypilot.com>

> An exam-prep platform for Taiwan graduate school admissions: past papers, AI-written model answers and admissions data. Non-profit and open source.

[![CI](https://github.com/yPinn/ProGrads/actions/workflows/ci.yml/badge.svg)](https://github.com/yPinn/ProGrads/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## 為什麼做這個網站

研究所的備考資訊散落在各校招生網頁、補習班與討論區，考生需要自行拼湊。ProGrads 將這些資訊整理在同一處，協助考生從選校、了解考科到反覆練習。

目前優先完成資訊工程與資訊管理相關系所，之後再擴充其他領域。

AI 解答都標示了複查狀態，僅供參考。發現錯誤時，可以直接在題目頁回報。

## 閱讀指引

| 想了解的事             | 文件                                 |
| ---------------------- | ------------------------------------ |
| 網站的定位與收錄原則   | [產品定位與範圍](docs/00-product.md) |
| 接下來的計畫           | [發展規劃](docs/09-roadmap.md)       |
| 更新或復原正式網站     | [正式環境維護手冊](deploy/README.md) |
| 在自己的電腦上執行專案 | [貢獻指南](CONTRIBUTING.md)          |
| 其他所有文件           | [文件總覽](docs/README.md)           |

## 專案組成

| 資料夾     | 內容                       |
| ---------- | -------------------------- |
| `apps`     | 網頁與 API                 |
| `packages` | 網頁、API 與工具共用的程式 |
| `tools`    | 整理題目與檢查內容的工具   |
| `deploy`   | 正式環境的設定與維護手冊   |
| `docs`     | 產品、架構與決策文件       |

題目與招生資料存放在另一個私有的內容庫，不包含在本專案中。沒有內容庫的權限仍可執行專案，只是不會顯示題目。

## 授權

程式碼採用 [MIT 授權](LICENSE)。考題內容不在授權範圍內，收錄原則請見[內容政策](docs/00-product.md#內容政策)。
