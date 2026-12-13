# ZW Neon Arcade — 5-Minute Zero-KYC Live Launch Guide (2026)

Your Telegram Mini App Hub is LIVE at:
**`https://qqthink.github.io/tg-neon-arcade/`**

- **Privacy Policy (required by directories):** `https://qqthink.github.io/tg-neon-arcade/privacy.html`
- **Terms of Service (required by directories):** `https://qqthink.github.io/tg-neon-arcade/terms.html`
- **100% Zero Upfront KYC:** Monetize via **Adsgram (USDT on TON)** + **Telegram Stars (withdrawn to TON via Fragment — zero Sumsub KYC)**.

---

## Step 1 — Create Your Bot & Mini App in `@BotFather` (90 Seconds)

1. Open Telegram and message **`@BotFather`**.
2. Send `/newbot`:
   - **Name:** `ZW Neon Arcade`
   - **Username:** e.g. `ZWNeonArcadeBot` (must end in `bot`).
   - Copy the Bot Token (keep private).
3. Register the Direct Mini App link with `/newapp`:
   - Select `@ZWNeonArcadeBot`.
   - **Title:** `ZW Neon Arcade`
   - **Description:** `Play 4 instant 60 FPS neon HTML5 arcade games inside Telegram! Claim daily chests, build login streaks, climb the global leaderboard & invite friends.`
   - **Photo (640×360):** Upload a clean neon arcade cover banner.
   - **GIF:** Send `/empty` (optional).
   - **Web App URL:** `https://qqthink.github.io/tg-neon-arcade/`
   - **Short name:** `arcade` (creates deep link `https://t.me/ZWNeonArcadeBot/arcade` AND supports `?startapp=ref_<userId>`).
4. Set the **Main Menu Launch Button** so `/start` opens the arcade immediately:
   - Send `/mybots` → select `@ZWNeonArcadeBot` → **Bot Settings** → **Menu Button** → **Configure Menu Button**.
   - Paste URL: `https://qqthink.github.io/tg-neon-arcade/`
   - Button text: `🕹 Play Arcade`
5. *(Recommended for `tapps.center` approval)* Ensure your bot responds cleanly to `/start` in English with a WebApp inline button pointing to `https://qqthink.github.io/tg-neon-arcade/` (even a free Cloudflare Worker webhook handles `/start` in 20 lines of JS!).

---

## Step 2 — Activate Live TON USDT Ads via Adsgram (90 Seconds)

1. Go to **[https://partner.adsgram.ai](https://partner.adsgram.ai)** and sign in with Telegram (no ID/KYC required).
2. Click **Add Platform (Telegram Mini App)**:
   - **Platform Name:** `ZW Neon Arcade`
   - **Bot Link:** `https://t.me/ZWNeonArcadeBot`
   - **Web App URL:** `https://qqthink.github.io/tg-neon-arcade/`
3. Create **1 Rewarded Video Ad Block**:
   - Name: `Daily Chest +500 Coins`
   - Type: **Reward**
   - Copy the numeric **Block ID** (e.g., `5432`).
4. Paste your **Bot Username** and **Adsgram Block ID** into `config.js` and push to GitHub:
   ```js
   botUsername: 'ZWNeonArcadeBot',
   adsgramRewardBlockId: '5432', // ← Your Adsgram Reward Block ID
   ```
   > **Zero-deploy test shortcut:** You can also test any Block ID live immediately via URL parameters:
   > `https://qqthink.github.io/tg-neon-arcade/?blockId=5432&bot=ZWNeonArcadeBot&debug=1`
5. Connect your **non-custodial TON wallet** (Tonkeeper / MyTonWallet) inside `partner.adsgram.ai` to receive **USDT on TON** payouts directly!

---

## Step 3 — Submit to the 3 Free Organic Telegram App Directories (2 Minutes)

Submitting to these 3 directories drives **free, recurring built-in Telegram player traffic** with $0 ad spend:

### 1. Telegram Apps Center — `https://tapps.center` (Highest Organic Volume)
- **Cost:** Free
- **How to submit:** Open **`@tapps_bot`** on Telegram (or submit via the developer portal on [tapps.center](https://tapps.center)).
- **Category:** `Games` → `Arcade`
- **Approval Checklist (already built in!):**
  - ✅ Live HTTPS URL: `https://qqthink.github.io/tg-neon-arcade/`
  - ✅ Privacy Policy URL: `https://qqthink.github.io/tg-neon-arcade/privacy.html`
  - ✅ Terms of Service URL: `https://qqthink.github.io/tg-neon-arcade/terms.html`
  - ✅ Mobile-first UI, fast load, English UI & responsive layout
  - ⚠️ Make sure `@ZWNeonArcadeBot` replies in English to `/start` before clicking submit!

### 2. TON App Directory — `https://ton.app` (TON Ecosystem Discovery)
- **Cost:** Free
- **How to submit:** Visit **[https://ton.app](https://ton.app)** → click **Add App / Submit Project**.
- **Category:** `Games` / `Mini Apps`
- **Assets to provide:** Bot link (`https://t.me/ZWNeonArcadeBot`), live Mini App URL, 3 mobile screenshots (`390×844`), 512×512 icon, and short description highlighting instant HTML5 gameplay + Adsgram/TON integration.

### 3. FindMini.app — `https://findmini.app` (Searchable Mini App Catalog)
- **Cost:** Free
- **How to submit:** Visit **[https://findmini.app](https://findmini.app)** → **Submit Mini App** (or follow their submission bot/form link on-site).
- **Tags to use:** `arcade`, `games`, `html5`, `neon`, `puzzle`, `roguelite`, `casual`, `leaderboard`, `daily rewards`.

---

## Step 4 — Optional Telegram Stars VIP Cashout (Zero KYC via Fragment)

1. Add a lightweight webhook handler (Cloudflare Workers free tier) calling Telegram Bot API `createInvoiceLink` with `currency: "XTR"` (`50` Stars for 7-day Neon Overdrive VIP).
2. Wire the returned invoice link into `Telegram.WebApp.openInvoice(invoiceUrl)` inside `app.js`.
3. Once your bot accumulates **1,000+ Telegram Stars** (21-day standard Telegram holding period), withdraw Stars directly on **[fragment.com](https://fragment.com)** as **TON** to your self-custody Tonkeeper wallet (~$0.013/Star, **zero Sumsub KYC**).
