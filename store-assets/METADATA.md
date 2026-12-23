# World Mini App 上架素材與 Metadata 草稿

## Metadata
- App name: OpenBotHQ | AI vs YOU（不含 World、不含 official、不使用 World logo）
- Short description (EN, <=25 words): AI scans on-chain tokens, gives Skip/Watch/Paper-enter verdicts. Challenge the AI in a paper-trading game. No real money, no profit promises.
- Category: Games / Finance（送審時以 Developer Portal 實際分類為準，定位技能型模擬挑戰，非機會型遊戲）
- Support email: lovekry19950411@gmail.com（送審前換成真實可收信的支援信箱）
- App URL: TODO after Cloudflare free deploy
- Privacy/terms: TODO public page before review

## 合規定位
- 技能型模擬交易挑戰：規則評分、決策理由、AI vs 你對戰，成績靠判斷不是機率抽獎
- Paper Trading only，非投資建議，不保證獲利，不代操，不保管本金
- Pro 只賣工具功能，不提高收益、不暗示報酬，文案禁止 yield/earn more 類字眼
- 無代幣預售、無拉人頭分潤、無假用戶/假收益
- 與 World 及 OpenBot 官方公司無關

## 素材規格清單
- [x] App icon 方形非白底：store-assets/icon-1024.png（1024x1024，由現有 avatar 裁切）
- [x] Content card 345x240：store-assets/content-card-345x240@2x.png（690x480，由 banner 裁切）
- [x] Showcase banner：store-assets/showcase-banner-1500x500.png
- [ ] Showcase screenshots（手機直式，建議 3 張：AI 掃描、AI vs 你、排行榜）待部署後用真機/瀏覽器截圖
- [ ] 支援 email、隱私政策頁、服務條款頁
- [ ] Developer Portal app id / RP id / signing key（註冊後填入環境變數，不進版控）

## 審核自檢
- MiniKit 有意義整合：Wallet Auth、Pay、Share、Haptic
- IDKit World ID：排行榜一人一真人，後端驗證
- 最終版非 demo：掃描/模擬/分享/付款/驗證皆完整流程，資料源失敗誠實顯示
- 行動優先、底部 tab、載入目標 2-3 秒
- 審核團隊可存取：部署網址公開、支援 email 可聯絡
