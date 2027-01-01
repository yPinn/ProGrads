# deploy — 正式環境的 API 部署與修正

前端推上 `main` 就會自動上線；**API 要在正式主機上手動部署**。拓樸與原理見 [docs/01-architecture.md](../docs/01-architecture.md) §部署拓樸。

## 主機上的結構

```text
~/ProGrads/
├─ .env.production          密碼與目前使用的映像（PROGRADS_API_IMAGE），只存在主機上
├─ .env.production.bak      上一次部署前的備份
└─ releases/<commit>/       每個版本一份原始碼，<commit> 為 12 碼
```

映像命名為 `prograds-api:git-<commit>`，容器屬於 Compose 專案 `prograds-prod`。資料庫放在獨立的 volume，部署 API 不會動到它。

## 改了什麼，要做什麼

| 改動                                                           | 動作                                          |
| -------------------------------------------------------------- | --------------------------------------------- |
| `apps/web`                                                     | 推上 `main`，自動上線                         |
| `apps/api`、`packages/*`、`deploy/` 的映像或 Compose、依賴升級 | 推上 `main`，再[部署 API](#部署-api)          |
| `packages/db` 有新的 migration                                 | 部署 API，並[套用 migration](#套用-migration) |
| 題目、招生、師資內容，或 seed                                  | [更新內容](#更新內容)                         |
| 只改文件                                                       | 不需部署                                      |

前端與 API 不會同時上線：推上 `main` 後前端先更新，API 要等手動部署。同時改兩邊時，新前端必須能搭配舊 API 運作，否則先推 API 的改動並部署，再推前端。

## 部署 API

先確認該 commit 的 CI 已通過，再於主機的終端機執行（在哪個目錄都可以）：

```bash
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release-api.sh | bash
```

[release-api.sh](release-api.sh) 會取得最新的 `main`、建置映像、檢查 migration、換上新容器，等健康檢查通過才更新 `.env.production`。建置期間舊版照常服務，切換時會中斷數秒。看到 `Released <commit>.` 才算完成。

### 確認已上線

```bash
docker ps --filter name=prograds-prod --format '{{.Names}} {{.Image}} {{.Status}}'
curl -s https://prograds-api.llazypilot.com/api/v1/stats
```

第一行的映像應是新的 commit，狀態為 `healthy`。

## 退回舊版

把第一行換成要退回的版本（12 碼）。腳本切換前會印出上一版的編號，也可以用 `docker images prograds-api` 查。映像還在就不必重新建置，約 20 秒完成。

```bash
C=0123456789ab
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release-api.sh | bash -s -- "$C"
```

退回只換程式，不會還原資料庫。

## 套用 migration

有未套用的 migration 時，腳本會在切換前停止，舊版繼續服務。先備份再套用，備份失敗就不會往下執行。完成後重跑部署指令：

```bash
cd ~/ProGrads
C=$(git ls-remote https://github.com/yPinn/ProGrads.git refs/heads/main | cut -c1-12)
docker exec prograds-prod-postgres-1 pg_dump -U prograds -Fc prograds > "backup-$(date +%Y%m%d-%H%M).dump" &&
PROGRADS_API_IMAGE=prograds-api:git-$C docker compose --env-file .env.production -f "releases/$C/deploy/compose.prod.yaml" run --rm --no-deps api pnpm --filter @prograds/db db:deploy
```

`C` 取的是最新的 `main`，與部署腳本的預設相同；部署的是指定版本時，改成那個編號。

需要還原時，把第二行換成實際的備份檔名。這會覆蓋備份之後的所有資料，包括使用者的錯誤回報：

```bash
cd ~/ProGrads
BACKUP=backup-20270101-0900.dump
docker exec -i prograds-prod-postgres-1 pg_restore -U prograds -d prograds --clean --if-exists --single-transaction < "$BACKUP"
```

## 更新內容

內容 repo 放在主機的 `~/ProGrads-content`。第一次使用要先下載；它是私有 repo，主機需有 GitHub 讀取權限。同步用不到 PDF，所以略過 LFS 檔案：

```bash
GIT_LFS_SKIP_SMUDGE=1 git clone https://github.com/yPinn/ProGrads-content.git ~/ProGrads-content
```

之後每次更新都執行下面這段：先取得最新內容，再用目前線上的版本執行 seed 與同步，取得失敗就不會同步。seed 有新增 slug 時，要先部署 API。

```bash
CONTENT="$HOME/ProGrads-content"
cd ~/ProGrads
C=$(sed -n 's/^PROGRADS_API_IMAGE=.*git-//p' .env.production)
GIT_LFS_SKIP_SMUDGE=1 git -C "$CONTENT" pull --ff-only &&
docker compose --env-file .env.production -f "releases/$C/deploy/compose.prod.yaml" run --rm --no-deps -v "${CONTENT}:/content:ro" -e CONTENT_DIR=/content api sh -c 'pnpm --filter @prograds/db db:seed && pnpm --filter @prograds/content-sync sync'
```

最後一行出現 `content-sync done:` 才算完成。頁面最長約 1 小時後才會顯示新內容，因為 API 回應有邊緣快取。

## 設定前端與 API 的共用密鑰

API 靠這組密鑰辨認前端伺服器，讓 SSR 的請求依訪客計算限流。沒設定時網站照常運作，只是所有訪客共用一份額度。更換密鑰時也照下面做，先刪掉 `.env.production` 裡舊的那一行。

1. 在主機產生密鑰，寫入 `.env.production` 並複製到剪貼簿，畫面不會顯示內容：

   ```bash
   KEY=$(openssl rand -hex 32)
   printf '\nPROGRADS_WEB_SERVER_KEY=%s\n' "$KEY" >> ~/ProGrads/.env.production
   printf %s "$KEY" | pbcopy
   ```

2. 在 Cloudflare 後台的 Pages 專案，到 Settings → Variables and Secrets，為 Production 新增 `NUXT_WEB_SERVER_KEY`，類型選 Secret，貼上密鑰。
3. 重跑[部署腳本](#部署-api)，並重新部署前端（推上 `main`，或在 Cloudflare 後台按 Retry deployment）。先後順序不影響。

## 出問題時

| 現象                     | 處理                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| API 沒有回應或出錯       | `docker logs --tail 100 prograds-prod-api-1` 看原因；剛部署過就先退回舊版                   |
| 部署了但線上還是舊版     | 用[確認已上線](#確認已上線)的指令看映像編號；不要在其他專案的目錄執行 `docker compose`      |
| 腳本停在健康檢查         | 新容器有問題，`.env.production` 仍指向舊版；用腳本印出的編號退回                            |
| 前端沒有更新             | 看該 commit 在 GitHub 的 Cloudflare Pages 檢查；失敗時到 Cloudflare 後台按 Retry deployment |
| 要改密碼、網域等環境變數 | 改 `.env.production` 後，用目前的 commit 重跑腳本。資料庫密碼要在 PostgreSQL 內同步修改     |

主機磁碟不足時，可刪除不再需要的舊映像（`docker rmi prograds-api:git-<commit>`），至少保留目前與上一版。
