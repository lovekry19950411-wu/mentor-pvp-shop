# OpenBotHQ World Mini App 分支

原版公開應用網站保留不動，這是 World App Mini App 分支，WLD 合規上線準備。
定位：技能型模擬交易挑戰。Paper Trading only，非投資建議，不保證獲利，不代操，不保管本金。
Pro 只賣工具功能，不提高收益。與 World 及 OpenBot 官方公司無關。

## 已完成
- 官方 template 基礎：worldcoin/minikit-js 的 next-15-template（MiniKit 2.0.3、IDKit、Next.js 15）
- MiniKit：初始化（MiniKitProvider）、Wallet Auth（NextAuth + SIWE）、Pay（USDC/WLD，`/api/initiate-payment` + `/api/confirm-payment` 後端驗證）、Share、Haptic
- IDKit World ID 驗證：排行榜一人一真人，`/api/rp-signature` 簽名 + `/api/verify-proof` 後端驗證
- 核心功能：DexScreener 真實掃描（Solana/Base/Ethereum）、規則結論跳過/觀察/模擬進場、AI 自動模擬帳戶、自選模擬（貼合約查詢）、AI vs 你對比、排行榜介面、分享結論
- 繁體中文/英文切換、底部 tab、行動優先
- 上架素材：`store-assets/` icon、content card、banner、METADATA.md
- 本地 build 驗證通過（2026-12-18，Next.js 15.5.31，`/` First Load JS 236 kB）

## 本地執行
```bash
cp .env.example .env.local   # 填入自己的值，不要提交
npm install
npm run dev
```

## 部署到免費託管（Vercel Free）
1. SHENG 用自己的帳號登入 vercel.com（免費 Hobby 方案，不要升級付費）
2. Import 這個專案目錄，Framework 選 Next.js
3. 在 Project Settings → Environment Variables 填 `.env.example` 列出的變數（真實值只填在 Vercel，不進版控、不貼聊天室）
4. Deploy，取得公開網址，確認手機開啟載入正常、掃描有真實資料
5. 注意免費方案用量限制，超過先煞車評估，不自動升級

## Developer Portal 註冊與 API key
1. SHENG 手機/電腦開啟 developer.world.org，用自己的帳號註冊團隊
2. Create App，名稱 OpenBotHQ | AI vs YOU，填 metadata（見 store-assets/METADATA.md）
3. 設定 App URL 為 Vercel 網址，支援 email 換成真實信箱
4. 取得 App ID、RP ID、RP signing key、team API key，填入 Vercel 環境變數後重新部署
5. Developer Portal MCP（https://developer.world.org/api/mcp）需 team API key 才能代管 app；key 只放安全儲存，不貼聊天室
6. 在 World App 內實測 Wallet Auth、World ID 驗證、Pay 小額、Share

## 送審清單
- [ ] Vercel 網址公開可開，審核團隊可存取測試
- [ ] 支援 email 真實可收信
- [ ] 隱私政策與服務條款公開頁
- [ ] Showcase screenshots 3 張（部署後截圖）
- [ ] WLD 金額等值更新、收款地址確認為 World Chain 可收地址並小額收轉測過
- [ ] 文案複查：無 World/official 字眼誤用、無提高收益暗示、無假用戶假收益
- [ ] Developer Portal 填完整資料後 submit for review

## 需要 SHENG 手機操作的權限清單
1. 註冊 World Developer Portal 團隊與 App（帳號在他手上）
2. 註冊/登入 Vercel 免費帳號並授權部署
3. 提供支援 email
4. 確認 World Chain 收款地址並做小額收/轉出測試
5. World App 真機測試與最後送審確認

## 2026-12-20 導師陪玩店模板（feature/mentor-pvp-shop）
- Git 原點：main + tag `base-template` (f4e3af3)；開發分支 `feature/mentor-pvp-shop`。壞了回原點：`git checkout main`。
- 介面：店舖/陪玩（反應挑戰）/PvP（非同步模擬對手）/排行/付款，AI 導師阿導陪玩。
- 登入：MiniKit Wallet Auth + NextAuth SIWE（官方邏輯），登入自動建用戶檔。
- 真人驗證：IDKit + `/api/rp-signature` + `/api/verify-proof` 後端驗證，nullifier 記錄防重複。
- 支付：MiniKit Pay USDC/WLD，`/api/initiate-payment` 記錄 reference，`/api/confirm-payment` 向 Developer Portal 後端驗證後記錄。收款地址 = SHENG World Chain 地址 0x8bfe4647304e9564c48f4457e5082275f200042f。
- 資料層：Cloudflare D1 `mentor-shop-db`（免費），表 users/matches/scores/rewards/payments/verifications；`/api/records` 讀寫分數/對局/排行/領獎，`/api/health` 健康檢查。無 D1 環境（如 Vercel）自動退回暫存記憶體並標示 ephemeral。
- 部署：Cloudflare Workers（免費）`mentor-shop-miniapp`，wrangler.jsonc 已綁 D1。Vercel 帳號已停用（402，需付款方式）依免費原則煞車不用。
- SHENG 需填 secrets（Cloudflare Dashboard → Workers → mentor-shop-miniapp → Settings → Variables and Secrets，或 wrangler secret put）：
  1. `RP_SIGNING_KEY` = Developer Portal 的 RP signing key（他自己保管，絕不貼聊天）
  2. `DEV_PORTAL_API_KEY` = Developer Portal team API key（api_ 開頭，付款後端驗證用）
  3. `NEXT_PUBLIC_PRO_WLD_AMOUNT` = 等值 WLD 金額（可後填）
  AUTH_SECRET/HMAC_SECRET_KEY 部署時自動產生。
- 未提交 World 審核；World App 真機登入/驗證/付款待 SHENG 填鑰後實測。
