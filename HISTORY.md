# Mentor PvP Shop（導師陪玩店）歷史紀錄

> 狀態：**已停工封存（2026-12-23）**
>
> SHENG 於 2026-12-23 08:52（Asia/Taipei）指示：「停吧，把你做過的事情 git 留下歷史紀錄說明，一直做不好，先放著吧，你就專心幫我處理日常瑣事就好。」
>
> 本文件只記錄歷史與待辦，**不代表登入已修好**。未經 SHENG 重新指示，不再部署、不再改程式、不再重試登入修復。

## 一句話結論

官方 World Mini App 模板、導師陪玩介面、資料庫、付款收款綁定與免費部署都已做出來，fix5 也已上線；但 SHENG 真機在 World App 內登入仍失敗（fix5 顯示 `Configuration`），真人驗證與付款因此從未在真機完整跑通。專案在此停下封存。

## 專案定位與原則

- 方向由 SHENG 於 2026-12-20 選定：AI 導師陪玩、真人 PvP 的 World Mini App「店」，先做官方模板（登入、支付、數據記錄），再規劃內容與裂變。
- 設計原則：AI 導師只陪玩/教學/提示；金錢由確定性規則處理；導師不能動玩家資金；非託管，不持有玩家私鑰，不承諾收益。
- 獎金構想：贊助商預付獎金池，玩家領 80%、店家抽 20%。**贊助商從未落實，獎金池只是示意。**
- 硬性成本規則：真實收入進來前只用免費/平台補助資源；遇到收費先煞車告知 SHENG。本專案全程使用免費資源，未花費。
- 前一套 OpenBotHQ / AI VS YOU 方案保留不刪，作為可能的第二套；導師店是第一套。兩套位置不可混淆（後述 Portal 名稱問題正源於此）。

## Git 結構

本地 repo（無 GitHub remote 推送紀錄以本地為準）：

| 分支 / 標籤 | Commit | 說明 |
|---|---|---|
| `main` + tag `base-template` | `f4e3af3` | 官方模板原點：MiniKit Wallet Auth + IDKit + Pay + D1 記錄層。壞了回原點：`git checkout main` |
| `feature/mentor-pvp-shop` | `c7acad7` 起 | 導師店開發分支（目前分支） |
| `feature/x402-merge` | `b310825` | x402 合併 stub，**已封存不做**（見下方「x402 誤會」） |

### Commit 時間線（feature/mentor-pvp-shop）

| Commit | 內容 |
|---|---|
| `f4e3af3` | base/template：官方 World Mini App 模板原點 |
| `c7acad7` | 導師 PvP 店介面、D1 記錄層、World Chain 收款地址 |
| `42806a6` | 部署與 secrets 填寫步驟文件 |
| `3fb5736` | 修白屏：正式環境不再用 `ssr:false` 包住整棵樹，商店改 server-render |
| `2f810b6` | **fix1**：登入→驗證流程、action 統一 `mentor-shop-verify`、付款 pending 狀態、logo 素材 |
| `e15d673` | **fix2**：MiniKit 傳入 appId、輪詢 `window.WorldApp` 重試偵測、登入按鈕永遠可點 |
| `ae6b84b` | **fix3**：正確 App ID 與收款地址寫成 literal fallback inline 進 client bundle |
| `49693ed` | **fix4**：不在 World App 時顯示 deep link 入口按鈕；walletAuth 補 fallback 檢查（復刻成功案例） |
| `2c4e666` | **fix5**：walletAuth 對齊成功案例（statement 簡化、效期 1 小時）、顯示真實錯誤、進 World App 自動登入一次 |

## 已完成的功能（程式面）

- **介面**：五個分頁——店舖 / 陪玩（反應挑戰、導師提示）/ PvP（非同步模擬對手，對局有存）/ 排行榜（資料庫即時）/ 付款；行動優先，AI 導師「阿導」陪玩。
- **登入**：官方 MiniKit Wallet Auth + NextAuth SIWE；登入自動在 D1 建用戶檔。（真機未成功，見下方失敗紀錄。）
- **真人驗證**：IDKit + `/api/rp-signature` + `/api/verify-proof`，後端向 Developer Portal 驗 proof，nullifier 寫入 `verifications` 防重複。（真機未跑通，因卡在登入。）
- **支付通道**：MiniKit Pay USDC/WLD；`/api/initiate-payment` 記錄 reference；`/api/confirm-payment` 向 Developer Portal 查 reference/收款人/狀態後才記錄確認。收款地址綁定 SHENG 的 World Chain 原生錢包 `0x8bfe4647304e9564c48f4457e5082275f200042f`（公開地址）。**從未有真實資金移動。**
- **資料層**：Cloudflare D1 `mentor-shop-db`（免費），表 `users/matches/scores/rewards/payments/verifications`；`/api/records` 讀寫分數/對局/排行/領獎記錄（寫入需錢包登入）；`/api/health` 健康檢查。無 D1 時退回暫存記憶體並標示 ephemeral。
- **建置檢查**：`tsc --noEmit`、OpenNext Cloudflare build、wrangler dry-run 皆曾通過。
- **商店素材**：導師機器人 icon、content card、showcase/banner 圖已生成多種尺寸（專案 `public/` 與 `workspace/your_files/mentor-shop-*`），Portal 圖片已上傳（含 badge，見下方）。

## 部署歷史

- Vercel 帳號被停用（402 `resource_creation_blocked`，要求付款方式），依免費原則煞車不用。
- 改用免費 Cloudflare Workers：`mentor-shop-miniapp`，網址 https://mentor-shop-miniapp.lovekry19950411.workers.dev/
- **2026-12-20 21:16** 首次上線，Muse 以首頁/health 200 回報「上線了」；SHENG 手機打開是**全白畫面**。根因：HTML 200 但 11 個 JS/CSS chunks 線上 404（assets 沒上傳成功），且頁面 client-only，JS 失敗即白屏。`3fb5736` 修復後於 2026-12-21 01:30 驗證：首頁含商店內容、11 chunks 全 200、health 正常。
- 之後 fix1（2026-12-21 10:36）、fix2（2026-12-21 12:04）、fix3（2026-12-21 下午）、fix5（2026-12-23 08:44 前）陸續部署；fix4 未單獨部署，包含在 fix5 內。
- 部署多次被 Cloudflare 權限卡逾時擋住，需要 SHENG 本人點批准卡；這是反覆打擾他的主要來源之一。
- **正確真機入口是 deep link**：https://world.org/mini-app?app_id=app_848250fc49736eca13dd4962f974e5cc
  workers.dev 網址在一般瀏覽器只會顯示「不在 World App 內」，不會跳轉。Muse 曾給錯入口，SHENG 於 2026-12-22 23:45 糾正。
- fix5 上線驗證（訪客端）：`/api/health` 回 `version:"v2026-12-22-fix5"`，database/walletAuth/worldId/rpSigningKeyConfigured/payReceiverConfigured 全 true；首頁 200 含「導師陪玩店」與 fix5 版號；11 chunks 全 200；線上 chunks 含正確 App ID。**注意：health/首頁正常不等於真機登入成功，歷史上多次在此誤判。**

## 登入失敗全紀錄（核心未解問題）

1. **2026-12-21 09:04** 真機：登入前半成功、Verify 顯示 "Failed to verify"、付款顯示收款地址未設定。判斷線上還是舊版，重新部署。
2. **2026-12-21 10:40** fix1 真機：步驟 1 按鈕灰色「請在 World App 內登入」。根因：`MiniKit.isInstalled()` 在 QR 掃碼 webview 注入較晚，provider 只 install 一次且沒傳 appId，永久判定不在 App 內。fix2 修此。
3. **2026-12-21 12:10** fix2 真機：登入彈窗顯示「登入 到 AI VS YOU」，之後「登入失敗，請重試」。當時判斷 App ID 綁錯舊 app。
4. **fix3** 把正確 App ID `app_848250fc49736eca13dd4962f974e5cc` 寫成 literal fallback inline 進 bundle（原本只在 wrangler runtime vars，build 時沒進 client，`MiniKit.install(undefined)` 導致彈窗 fallback 到舊 app 名稱）。
5. **2026-12-22 23:45** SHENG 點 workers.dev 網址沒跳轉、提示不在網頁內。查清是入口給錯，應給 deep link；同時對照 SHENG GitHub 成功案例 `lovekry19950411-wu/my-first-mini-app`（`src/auth/wallet/index.ts`：取 nonce → `MiniKit.walletAuth` → 檢查 `executedWith === "fallback"` → 後端驗 SIWE），補上 fallback 檢查（fix4）。
6. **2026-12-23 02:36** SHENG 用 deep link 成功跳轉進 Mentor PvP Shop，但登入彈窗**仍顯示「到 AI VS YOU」**，登入後仍失敗。查證：線上 fix3 所有 chunks 只含正確 App ID、無舊 ID；deep link 標題顯示 Mentor PvP Shop，證明該 ID 就是導師店。**彈窗名稱是 Developer Portal 裡這個 app 的原始 app 名稱仍為 AI VS YOU**（商店顯示名改了、app 原始名沒改）。此項需 SHENG 在 Portal 改名，程式端改不了；World MCP 憑證回 403，Muse 查不了也改不了。
   同時發現登入真實錯誤被程式 catch 吞掉，只顯示「請確認在 World App 內開啟」；與成功案例差異還有 statement 用隨機 UUID、效期 7 天（成功案例 statement 簡單、效期 1 小時）。
7. **fix5** 對齊成功案例：statement 改 `Sign in to Mentor PvP Shop`、效期 1 小時、檢查 `result.data` 錯誤碼、失敗顯示真實錯誤、進 World App 自動登入一次。部署曾被權限卡逾時擋住兩次，2026-12-23 早上 SHENG 批准後上線。
8. **2026-12-23 08:47** SHENG 真機截圖（fix5）：自動登入有觸發，但顯示「登入失敗，請重試 / 登入失敗：Configuration，再點一次。」步驟 2 仍「先登入才能驗證」。
   - `Configuration` 是這次新露出的真實錯誤字串（fix5 的錯誤顯示有作用），但**根因未查清**：看起來像 NextAuth 設定層錯誤（例如 AUTH_SECRET、callback/URL、trust host 等設定問題），但這只是推測，未驗證，不得當結論。
   - SHENG 隨即叫停，不再繼續查。

### 教訓（給未來接手者）

- 首頁 200、health 全 true、chunks 含正確 ID，都**不能**證明真機登入成功；只有 SHENG 真機彈窗與登入結果算數。歷史上多次以伺服器端證據宣布修好，損害信任。
- 入口永遠給 deep link，不要給 workers.dev 當真機入口。
- 先對照 SHENG 自己的成功案例 `my-first-mini-app`，再查官方流程；不要自己猜。
- 部署權限卡要 SHENG 本人點， fixes 應合併成一輪再部署，不要一修一部署反覆打擾。
- 錯誤不要吞：fix5 露出 `Configuration` 至少讓問題可定位。

## Developer Portal 狀態

- App：Mentor PvP Shop（第一套），App ID `app_848250fc49736eca13dd4962f974e5cc`，RP ID `rp_09c23832f18f6a8a`。
- **Portal app 原始名稱仍是 AI VS YOU**，商店顯示名已改 Mentor PvP Shop；登入彈窗顯示前者。待 SHENG 在 Developer Portal 改 app 名稱。
- Slogan：`AI mentor coaches. You beat humans.`
- 描述、App URL 與官網（workers.dev 網址）已填；語言英文優先。
- 圖片：content card、showcase 已上傳；app badge 多次失敗，最後 SHENG 於 2026-12-21 07:31 發現是他瀏覽器翻譯擴充擋住上傳，關掉後自己上傳成功。
- **World 審核已於 2026-12-21 07:39 由 SHENG 提交**（他判斷審核很慢要早送），當時狀態 under review；結果未知。未經 SHENG 明確確認，不要重送或改審核內容。
- Mini-app permissions 頁：曾請 SHENG 填 additional domain `mentor-shop-miniapp.lovekry19950411.workers.dev` 與 payment whitelist 收款地址；**是否真的填好未確認**。Permit2/contract entry points 留空（不需要）。

## 金鑰與設定狀態（不含任何金鑰值）

- `RP_SIGNING_KEY`：health 顯示已設定（2026-12-21 08:53 起 true），但在 Worker 裡是 **plain_text 變數**（後台可見），應改為 Secret 類型並考慮輪換。值從未記錄在本文件或 repo。
- `DEV_PORTAL_API_KEY`：**仍未進 Worker**，health `paymentVerificationConfigured:false`，付款後端驗證未啟用；缺鑰時付款記錄為 `pending_verification` 而非 500。SHENG 曾在聊天貼過一把 team API key，已視為外洩、未使用未儲存，必須在 Portal 重新產生後由他自己填入 Cloudflare，絕不再貼聊天。另有 Muse 安全連接存了一份 World Dev Portal 憑證（2026-12-21 08:45），但那不會自動填進 Worker。
- `NEXT_PUBLIC_PRO_WLD_AMOUNT`（WLD 金額）：未設定，health `wldAmountConfigured:false`。
- `AUTH_SECRET` / `HMAC_SECRET_KEY`：部署時自動產生，SHENG 不需填。（fix5 的 `Configuration` 錯誤是否與此有關，未查清。）
- SHENG 曾在聊天貼過 signer 私鑰（2026-12-18、2026-12-21），皆視為外洩、未使用未儲存；他表示已輪換。私鑰永遠只由他自己填入託管環境，不經 Muse、不進 repo、不貼聊天。
- 填鑰位置：Cloudflare Dashboard → Workers → `mentor-shop-miniapp` → Settings → Variables and Secrets（production）。給 SHENG 步驟時要給直接連結與書面步驟，不要只用語音講（他 2026-12-20 明說聽不懂）。

## x402 誤會（已封存）

- SHENG 已用另一台電腦完成 Base 代理 x402 協議；他 2026-12-22 23:40 明確糾正：Muse 主責是 World 店完成，讓 Muse 看 Git 只是找可用素材，**不是要 Muse 做 x402**。
- Muse 誤做了本地分支 `feature/x402-merge`（`b310825`，`/api/x402-mentor-tip` stub，未部署、零花費）。該分支封存不動，未經指示不要合併或啟用。

## 其他未完成事項

- 真 PvP 配對未做：目前是非同步模擬對手。候選骨架 `htlin222/kahoot-cf`（MIT 授權，Cloudflare 即時多人房間＋排行榜），SHENG 尚未決定是否接。另兩個 GitHub 模板（Farcaster+World 雙入口、MiniKit 登入範例）無 LICENSE，只能看做法不能抄。
- 贊助商獎金發放未接：只有 reward 記錄表，無贊助商、無實際發放流程。
- 部署過程曾在 GitHub `my-first-mini-app` 建臨時分支 `deploy-tmp-fix5` 放 payload（公開 repo、無密鑰），建議事後刪除。
- 三部內容與裂變策略未規劃（原定模板跑通後才做）。

## 若未來重啟，待辦順序（未經 SHENG 指示不要執行）

1. SHENG 在 Developer Portal 把 app 原始名稱 AI VS YOU 改為 Mentor PvP Shop。
2. 查清 fix5 `Configuration` 錯誤根因（先看 NextAuth 設定：AUTH_SECRET 是否存在、callback URL、trust host、SIWE 驗證路徑），對照成功案例 `my-first-mini-app`，合併成一輪修復再部署。
3. SHENG 真機用 deep link 驗證：彈窗顯示 Mentor PvP Shop → 自動/手動登入成功顯示錢包 → 真人驗證成功 → 小額付款。
4. SHENG 自己填入重新產生的 `DEV_PORTAL_API_KEY` 與 WLD 金額；`RP_SIGNING_KEY` 改 Secret 並考慮輪換；確認 Portal payment whitelist 與 additional domain。
5. 刪除 GitHub 臨時分支 `deploy-tmp-fix5`；確認 World 審核結果。
6. 之後才談真 PvP 配對（kahoot-cf）、贊助商、內容與裂變。

## 相關文件

- `README.md`：專案說明與部署/secrets 步驟（部分內容為舊 OpenBotHQ 分支時期，未全面更新，以本文件狀態為準）。
- 方案位置交接表：`workspace/your_files/方案位置交接表.md`
- 金鑰填寫清單：`workspace/your_files/金鑰填寫清單.md`
- 真機測試清單：`workspace/your_files/真機測試清單.md`
- 主題記憶：`~/memory/topics/mentor-pvp-shop.md`

## fix6（2026-12-23 PC 版接手，官方模板套用）
- 使用者重新指示修復：登入/真人驗證/支付照 World 官方模板套進半成品，源碼以乾淨歷史建私人 repo mentor-pvp-shop（不帶舊 .git，舊歷史掃描無真 secret、只有 .env.example 佔位；.open-next/.wrangler/node_modules 排除）。
- 登入換官方三檔形狀：GET /api/nonce（UUID 去連字號+cookie）→ MiniKit.walletAuth → POST /api/complete-siwe（cookie 比對+verifySiweMessage）→ HMAC 簽名 wallet_address cookie session。移除 NextAuth credentials authorize（Configuration 錯誤路徑）與 middleware。
- 真人驗證保留 IDKit + rp-signature（env 改 handler 內讀、RP_ID 對齊 wrangler）+ verify-proof（already verified 當成功、nullifier 存 D1）。
- 付款後端 reference 改 /api/generate-nonce（綁錢包/token/金額），confirm-payment 加登入檢查、reference 歸屬與冪等；金額 tokenToDecimals（原已有）。
- 版本對齊官方：minikit 2.0.3、idkit 4.1.2、next 15.2.8；無殘留 MiniKit.verify()。
- 待真機驗證：deep link 登入→驗證→小額付款。DEV_PORTAL_API_KEY 未補前付款後端驗證仍 pending；Portal App 本名 AI VS YOU 待改。
