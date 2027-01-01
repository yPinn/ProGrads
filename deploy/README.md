# 正式環境維護手冊 — 發布、退回與還原

本手冊說明如何更新正式網站，以及出問題時如何復原。日常操作都在 GitHub 網頁上完成，不需要程式背景。文中的專有名詞在[文末](#名詞說明)統一解釋。

需要架設新主機、搬遷主機或安裝執行機時，請改讀《[正式主機建置手冊](setup.md)》。

## 網站如何更新

網站由三個部分組成，更新方式分為兩種。

| 部分                 | 所在位置       | 更新方式                 |
| -------------------- | -------------- | ------------------------ |
| 網頁                 | Cloudflare     | 程式通過檢查後，自動更新 |
| API                  | 正式主機       | 由發布流程更新           |
| 題目、招生與師資內容 | 主機上的資料庫 | 由發布流程更新           |

發布流程是私有內容庫 ProGrads-content 裡名為 **Release** 的工作。它會先更新 API，再更新內容；沒有變動的部分會自動略過，因此重複執行不會造成影響。

更新內容之前，流程會先備份資料庫，並用這份備份演練一次。演練成功才會寫入正式資料庫。

## 發布

### 自動發布

開啟自動發布後，內容通過檢查就會立即發布，API 的更新則會定期檢查並套用，平時不需要任何操作。

開關位於 ProGrads-content 的 **Settings → Secrets and variables → Actions → Variables**。將 `AUTO_RELEASE` 設為 `true` 即開啟，改為 `false` 即暫停。暫停期間仍可手動發布。

### 手動發布

1. 開啟 ProGrads-content 的 **Actions** 頁面，選擇左側的 **Release**。
2. 按下 **Run workflow**，選項全部留白，再按一次確認。
3. 等待工作結束。出現綠色勾號即表示成功。

新內容最長約需一小時才會出現在網站上，因為網頁會暫存先前取得的資料。

## 發布停下來時

為了避免誤刪資料，遇到下列情況時流程會停止並顯示失敗，等待維護者確認。請先開啟該次工作的紀錄，查看停止的原因。

| 停止的原因                         | 確認無誤後的做法                                                 |
| ---------------------------------- | ---------------------------------------------------------------- |
| 資料庫的結構需要變更               | 重新手動發布，並勾選「套用資料庫結構變更」                       |
| 這次更新會刪除較多資料             | 核對紀錄列出的資料表與筆數，再勾選「允許同步刪除超過 5% 的資料」 |
| 新版 API 無法正常運作（unhealthy） | 網站已自動換回舊版。請修正程式，流程不會重複嘗試同一版本         |
| 內容未通過檢查                     | 依紀錄修正內容檔案後重新推送                                     |

流程停止時，尚未更新的部分會維持原狀，網站可以繼續使用。

## 退回舊版 API

新版 API 上線後才發現問題時，可以換回先前的版本。

1. 在先前成功的 Release 紀錄中，找到要退回的版本編號。編號共 12 碼，由數字與小寫字母組成。
2. 按下 **Run workflow**，將編號填入「只把 API 退回這個版本」，再確認執行。

退回只會更換程式，不會改變資料庫的內容。自動發布也不會把它換回來，直到 API 的程式再次更新。

## 還原資料庫

> **注意**：還原會覆蓋備份之後的所有資料，包括使用者送出的錯誤回報，而且無法復原。

備份存放在主機的 `~/ProGrads/backups`，檔名即為備份時間。還原前請先暫停自動發布，再於主機的「終端機」執行以下指令，並將第二行換成要使用的備份檔名：

```bash
cd ~/ProGrads
BACKUP=backups/20270101-090000.dump
docker exec -i prograds-prod-postgres-1 pg_restore -U prograds -d prograds --clean --if-exists --single-transaction < "$BACKUP"
rm -f .last-sync
```

完成後手動發布一次，讓內容恢復到最新狀態。

## 無法使用 GitHub 時

GitHub 或執行機暫時無法使用時，可以直接在主機的「終端機」發布，效果與按下按鈕相同：

```bash
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release.sh | bash
```

需要套用資料庫結構變更時，在結尾加上選項。若要允許刪除較多資料，請將 `--migrate` 換成 `--allow-deletes`：

```bash
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release.sh | bash -s -- --migrate
```

退回舊版 API 時，將編號換成實際的版本：

```bash
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release-api.sh | bash -s -- 0123456789ab
```

這種方式會讀取主機上的 `~/ProGrads-content`。第一次使用前，請先以有權限的 GitHub 帳號下載：

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/yPinn/ProGrads-content.git ~/ProGrads-content
```

## 常見問題

**發布工作一直停在等待中。** 執行機沒有連線。請確認主機已開機、已登入且未進入睡眠，再到 ProGrads-content 的 **Settings → Actions → Runners** 查看狀態。等待超過 24 小時的工作會自動取消，重新發布即可。

**網站沒有顯示最新的網頁。** 在 GitHub 查看該次更新的 Cloudflare Pages 檢查結果。若為失敗，到 Cloudflare 後台的 Pages 專案按下 **Retry deployment**。

**網站顯示無法取得資料。** 在主機執行以下指令。三行結果分別是服務狀態、API 是否回應，以及最近的錯誤紀錄。若剛發布過新版，請先退回舊版。

```bash
docker ps --filter name=prograds-prod
curl -s https://prograds-api.llazypilot.com/api/v1/health
docker logs --tail 50 prograds-prod-api-1
```

**主機的磁碟空間不足。** 以 `docker images prograds-api` 列出保留的版本，再用 `docker rmi` 加上完整名稱刪除較舊的版本。請至少保留目前與前一個版本。

## 名詞說明

| 名詞           | 說明                                                        |
| -------------- | ----------------------------------------------------------- |
| API            | 提供題目與招生資料給網頁使用的服務                          |
| 版本編號       | 每次程式變更的識別碼，GitHub 稱為 commit                    |
| 推送           | 將電腦上的變更上傳到 GitHub                                 |
| 發布           | 將 GitHub 上的最新版本更新到正式網站                        |
| 執行機         | 安裝在主機上的 GitHub 程式，負責執行發布流程，英文為 runner |
| 資料庫結構變更 | 調整資料的存放方式，例如新增一個欄位，程式中稱為 migration  |

## 相關文件

- [正式主機建置手冊](setup.md)：架設、搬遷與設定主機。
- [系統架構](../docs/01-architecture.md)：各部分如何連接，以及設計上的限制。
- [決策紀錄](../docs/06-decisions.md)：發布方式的選擇理由，見 D11 與 D12。
