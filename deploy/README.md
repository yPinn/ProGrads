# deploy — 正式環境的發布、退回與還原

前端推上 `main` 就會自動上線。API 與內容由「發布」流程更新：在 GitHub 觸發，由正式主機（Mac）執行 [release.sh](release.sh)。拓樸與原理見 [docs/01-architecture.md](../docs/01-architecture.md) §部署拓樸。

## 主機上的結構

```text
~/ProGrads/
├─ .env.production          密碼與目前使用的映像（PROGRADS_API_IMAGE），只存在主機上
├─ .env.production.bak      上一次部署前的備份
├─ .last-api-release        發布流程上次部署的版本
├─ .last-sync               上次同步的內容與 API 版本
├─ backups/                 每次同步前的資料庫備份，保留最新 14 份
├─ releases/<commit>/       每個版本一份原始碼，<commit> 為 12 碼
└─ source/                  用來比對版本差異的原始碼
```

映像命名為 `prograds-api:git-<commit>`，容器屬於 Compose 專案 `prograds-prod`。資料庫放在獨立的 volume，部署 API 不會動到它。

## 發布

在私有內容 repo 的 Actions → Release 執行。發布流程依序做兩件事，沒有變動就略過：

1. **API**：找出 `main` 上最新一個 CI 通過的 commit。映像的內容有變才部署，建置期間舊版照常服務，切換時中斷數秒。
2. **內容**：先備份，把備份還原到暫存資料庫並在那裡演練 seed 與同步，都沒問題才同步正式資料庫。頁面最長約 1 小時後才會顯示新內容，因為 API 回應有邊緣快取。

| 觸發方式                   | 時機                                                   |
| -------------------------- | ------------------------------------------------------ |
| 內容推上 `main` 且驗證通過 | 自動，需開啟自動發布                                   |
| 每 30 分鐘檢查一次         | 自動，需開啟自動發布；API 與 seed 的改動由此上線       |
| 按 Run workflow            | 隨時                                                   |
| 在主機終端機執行（備援）   | GitHub 或執行機故障時，見[在主機上執行](#在主機上執行) |

**自動發布的開關**是內容 repo 的 Actions 變數 `AUTO_RELEASE`（Settings → Secrets and variables → Actions → Variables），值為 `true` 時才會自動執行。要暫停就改成其他值，手動按鈕不受影響。

### 需要你確認的情況

流程會停下並顯示失敗，正式環境維持原狀。看過紀錄後，按 Run workflow 並勾選對應選項：

| 停下的原因                       | 選項                                                   |
| -------------------------------- | ------------------------------------------------------ |
| 有未套用的 migration             | 套用資料庫結構變更。會先備份再套用                     |
| 同步會讓某張資料表少超過 5% 的列 | 允許同步刪除超過 5% 的資料。紀錄會列出資料表與前後筆數 |

前端與 API 不會同時上線：推上 `main` 後前端先更新。同時改兩邊時，新前端必須能搭配舊 API 運作，否則先推 API 的改動並發布，再推前端。

### 在主機上執行

效果與按鈕相同，選項為 `--migrate` 與 `--allow-deletes`。內容取自 `~/ProGrads-content`：

```bash
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release.sh | bash
```

第一次使用要先下載內容 repo。它是私有的，主機需有 GitHub 讀取權限：

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/yPinn/ProGrads-content.git ~/ProGrads-content
```

### 確認已上線

```bash
docker ps --filter name=prograds-prod --format '{{.Names}} {{.Image}} {{.Status}}'
curl -s https://prograds-api.llazypilot.com/api/v1/stats
```

第一行的映像應是新的 commit，狀態為 `healthy`。

## 退回舊版

在 Run workflow 的「退回這個版本」填入 12 碼 commit。切換前的紀錄會印出上一版的編號，也可以用 `docker images prograds-api` 查。映像還在就不必重新建置，約 20 秒完成。在主機上則執行：

```bash
C=0123456789ab
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release-api.sh | bash -s -- "$C"
```

退回只換程式，不會還原資料庫。之後的自動發布不會把它換回來，直到 `main` 的 API 程式再有變動。

## 還原資料庫

這會覆蓋備份之後的所有資料，包括使用者的錯誤回報。先關閉自動發布，再把第二行換成實際的備份檔名：

```bash
cd ~/ProGrads
BACKUP=backups/20270101-090000.dump
docker exec -i prograds-prod-postgres-1 pg_restore -U prograds -d prograds --clean --if-exists --single-transaction < "$BACKUP"
rm .last-sync
```

刪除 `.last-sync` 後，下次發布才會重新同步內容。

## 設定執行機

執行機（self-hosted runner）是常駐在主機上的 GitHub 程式，由它主動連到 GitHub 領取工作，不需開放連入。**只能登記在私有的內容 repo**：登記在公開 repo 時，任何人的 PR 都可能在主機上執行程式。

1. 內容 repo 的 Settings → Actions → Runners → New self-hosted runner，選 macOS 與主機的架構，在主機上照頁面指令下載並執行 `config.sh`，選項都用預設值。
2. 在同一個資料夾安裝成登入後自動啟動的服務：

   ```bash
   ./svc.sh install && ./svc.sh start
   ```

3. 回到 Runners 頁面，狀態應為 Idle。
4. 先按 Run workflow 手動發布一次，確認成功後再把 `AUTO_RELEASE` 設為 `true`。

主機要保持開機、已登入且不睡眠，Docker 也要設為登入後自動啟動。主機離線時工作會排隊，恢復連線後才執行。

## 設定前端與 API 的共用密鑰

API 靠這組密鑰辨認前端伺服器，讓 SSR 的請求依訪客計算限流。沒設定時網站照常運作，只是所有訪客共用一份額度。更換密鑰時也照下面做，先刪掉 `.env.production` 裡舊的那一行。

1. 在主機產生密鑰，寫入 `.env.production` 並複製到剪貼簿，畫面不會顯示內容：

   ```bash
   KEY=$(openssl rand -hex 32)
   printf '\nPROGRADS_WEB_SERVER_KEY=%s\n' "$KEY" >> ~/ProGrads/.env.production
   printf %s "$KEY" | pbcopy
   ```

2. 在 Cloudflare 後台的 Pages 專案，到 Settings → Variables and Secrets，為 Production 新增 `NUXT_WEB_SERVER_KEY`，類型選 Secret，貼上密鑰。
3. 重新啟動 API（在 `~/ProGrads` 用[退回舊版](#退回舊版)的指令填入目前版本），並重新部署前端（推上 `main`，或在 Cloudflare 後台按 Retry deployment）。先後順序不影響。

## 出問題時

| 現象                     | 處理                                                                                                           |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| API 沒有回應或出錯       | `docker logs --tail 100 prograds-prod-api-1` 看原因；剛部署過就先退回舊版                                      |
| 部署了但線上還是舊版     | 用[確認已上線](#確認已上線)的指令看映像編號；不要在其他專案的目錄執行 `docker compose`                         |
| 發布失敗，顯示 unhealthy | 已自動換回舊版。看紀錄中的 API 日誌找原因；自動發布會等 API 程式再有變動才重試                                 |
| 前端沒有更新             | 看該 commit 在 GitHub 的 Cloudflare Pages 檢查；失敗時到 Cloudflare 後台按 Retry deployment                    |
| 要改密碼、網域等環境變數 | 改 `.env.production` 後，用目前的 commit 執行[退回舊版](#退回舊版)的指令。資料庫密碼要在 PostgreSQL 內同步修改 |

主機磁碟不足時，可刪除不再需要的舊映像（`docker rmi prograds-api:git-<commit>`），至少保留目前與上一版。
