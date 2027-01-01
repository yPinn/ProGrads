# 正式主機建置手冊 — 架設、搬遷與設定

本手冊說明如何在一台 Mac 上重現 ProGrads 的正式環境。依序完成所有步驟後，主機會提供 API 與資料庫，並能從 GitHub 接收發布。

- **架設新主機**：依序完成所有步驟。
- **從舊主機搬遷**：依序完成所有步驟，並在步驟三還原舊主機的備份。
- **現有主機只缺執行機**：只需完成[步驟五](#步驟五安裝執行機)與[步驟六](#步驟六第一次發布)。

日常的發布與復原請見《[正式環境維護手冊](README.md)》。

## 事前準備

需要下列帳號權限：

- GitHub 上 ProGrads-content 的管理權限。
- Cloudflare 上網站所屬網域的管理權限。

所有指令都在 Mac 的「終端機」執行，可以整段複製貼上。

## 步驟一：安裝必要軟體

1. 安裝 [Docker Desktop](https://www.docker.com/products/docker-desktop/)，並在設定中勾選 **Start Docker Desktop when you sign in to your computer**。
2. 執行 `xcode-select --install` 安裝 Git。若顯示已安裝，可直接繼續。
3. 在系統設定中關閉自動睡眠。主機必須保持開機並登入，網站才能正常運作。

執行以下指令，兩行都顯示版本即表示完成：

```bash
git --version
docker version --format '{{.Server.Version}}'
```

## 步驟二：建立設定檔

以下指令會建立資料夾，並產生一組隨機的資料庫密碼。設定檔只存在主機上，請勿上傳或傳送給他人。

```bash
mkdir -p ~/ProGrads && cd ~/ProGrads
(set -C; umask 077; printf 'PROGRADS_DB_PASSWORD=%s\nPROGRADS_API_IMAGE=prograds-api:git-none\n' "$(openssl rand -hex 24)" > .env.production)
```

若顯示檔案已存在（file exists），表示主機先前已設定過，原有的設定不會改變。

## 步驟三：啟動資料庫

```bash
cd ~/ProGrads
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/compose.prod.yaml |
  docker compose --env-file .env.production -f - up -d --wait postgres
```

最後一行顯示 `Healthy` 即表示完成。

**從舊主機搬遷時**，先在舊主機暫停自動發布，並匯出最新的資料：

```bash
docker exec prograds-prod-postgres-1 pg_dump -U prograds -Fc prograds > ~/prograds.dump
```

將 `prograds.dump` 複製到新主機的個人資料夾，再於新主機匯入：

```bash
docker exec -i prograds-prod-postgres-1 pg_restore -U prograds -d prograds --clean --if-exists --single-transaction < ~/prograds.dump
```

## 步驟四：連接網域

API 只在主機內部運作，由 Cloudflare Tunnel 對外提供服務，因此不需要更改路由器設定。

1. 在 Cloudflare 後台開啟 **Networking → Tunnels**，選擇 **Create a tunnel** 並命名。
2. 選擇 macOS，複製畫面提供的安裝指令，在主機上執行。
3. 連線成功後，在該通道的 **Routes** 分頁選擇 **Add route → Published application**。
4. 網址填入 `prograds-api.llazypilot.com`，**Service URL** 填入 `http://localhost:18088`。

搬遷主機時，請將原有的網址改指向新的通道，並在新主機確認正常後再停用舊主機。

## 步驟五：安裝執行機

執行機會主動連線到 GitHub 領取工作，因此主機不需要開放外部連線。

> **注意**：執行機只能安裝在私有的 ProGrads-content。若安裝在公開的 ProGrads，外部人士可能藉由提出修改，在主機上執行程式。

1. 開啟 ProGrads-content 的 **Settings → Actions → Runners**，選擇 **New self-hosted runner**。
2. 選擇 macOS 與主機的處理器類型。Apple 晶片請選 ARM64。
3. 在主機上依序執行頁面顯示的下載與設定指令，所有問題都按 Enter 採用預設值。頁面提供的權杖在一小時後失效，逾時請重新整理頁面。
4. 略過頁面最後的 `./run.sh`，改在同一個資料夾執行以下指令，讓執行機在登入後自動啟動：

   ```bash
   ./svc.sh install
   ./svc.sh start
   ./svc.sh status
   ```

5. 回到 **Runners** 頁面，確認執行機已列出並顯示為連線狀態。

## 步驟六：第一次發布

1. 在 ProGrads-content 的 **Actions → Release** 按下 **Run workflow**。全新的主機請勾選「套用資料庫結構變更」，其他情況則全部留白。
2. 等待工作完成。第一次需要建立程式，時間會比平常久。
3. 執行以下指令，確認 API 已對外提供服務：

   ```bash
   curl -s https://prograds-api.llazypilot.com/api/v1/stats
   ```

   結果應列出學校、科目與考卷的數量。

4. 將變數 `AUTO_RELEASE` 設為 `true`，[開啟自動發布](README.md#自動發布)。

## 步驟七：設定前端與 API 的共用密鑰

API 會限制每位訪客的使用頻率，並以這組密鑰確認請求來自本站的網頁。未設定時網站仍可使用，但所有訪客會共用同一份額度。

1. 在主機產生密鑰。指令會將它存入設定檔，並複製到剪貼簿：

   ```bash
   cd ~/ProGrads
   KEY=$(openssl rand -hex 32)
   sed -i.bak '/^PROGRADS_WEB_SERVER_KEY=/d' .env.production
   printf '\nPROGRADS_WEB_SERVER_KEY=%s\n' "$KEY" >> .env.production
   printf %s "$KEY" | pbcopy
   ```

2. 在 Cloudflare 後台的 Pages 專案開啟 **Settings → Variables and Secrets**，為 Production 新增類型為 Secret 的 `NUXT_WEB_SERVER_KEY`，貼上密鑰。
3. 依照〈[套用設定的變更](#套用設定的變更)〉重新啟動 API，並在 Pages 專案按下 **Retry deployment**。

日後更換密鑰時，重複以上步驟即可。

## 套用設定的變更

修改 `~/ProGrads/.env.production` 後，執行以下指令，以目前的版本重新啟動 API：

```bash
CURRENT=$(sed -n 's/^PROGRADS_API_IMAGE=.*git-//p' ~/ProGrads/.env.production)
curl -fsSL https://raw.githubusercontent.com/yPinn/ProGrads/main/deploy/release-api.sh | bash -s -- "$CURRENT"
```

資料庫密碼不適用這個方式，因為資料庫內部也必須同時更改。

## 主機上的檔案

所有檔案都位於 `~/ProGrads`。除設定檔與備份外，其餘檔案由發布流程自動管理，請勿手動修改。

| 名稱              | 用途                       |
| ----------------- | -------------------------- |
| `.env.production` | 密碼與目前使用的 API 版本  |
| `backups/`        | 資料庫備份，只保留最近數份 |

## 參考資料

- GitHub：[新增執行機](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/add-runners)、[將執行機設為自動啟動](https://docs.github.com/en/actions/how-tos/manage-runners/self-hosted-runners/configure-the-application)、[執行機的安全建議](https://docs.github.com/en/actions/reference/security/secure-use)
- Cloudflare：[建立 Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)
- Docker：[Docker Desktop 設定](https://docs.docker.com/desktop/settings-and-maintenance/settings/)
