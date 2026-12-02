# Zaza: setup guide (≈20 minutes, all free)

The website already works in **preview mode**: customers can browse, add to bag, check out and pay by UPI. Each order is then sent to you as a pre-filled WhatsApp message.

Complete parts B and C to switch on **accounts, order history, the admin dashboard, automatic emails and reminders**. Do every step while signed in to **zazafragrancesconnect@gmail.com**.

---

## A. Website (GitHub Pages) ✅ already done
Your site: **https://jamierox.github.io/Zaza/**
- Repo → Settings → Pages → *Deploy from a branch* → `claude/amazing-albattani-7y2cuw` (or `main` once merged) → `/ (root)`.
- Every push updates the site within about a minute.

## B. Firebase (accounts + database): ~15 min, step by step

**Before you start:** use a laptop/desktop browser (the Firebase console is awkward on a phone). Be signed in to Google as **zazafragrancesconnect@gmail.com** only. If you have several Google accounts, use an incognito/private window so the wrong one isn't picked. Firebase moves buttons around now and then; if a name differs slightly, look for the closest match.

### B1. Create the project (2 min)
1. Open **https://console.firebase.google.com**.
2. Click **Create a project** (may say *Get started with a Firebase project* or *Add project*).
3. **Project name:** type `zaza-fragrances` → tick the terms checkbox → **Continue**.
   Under the name you'll see a **Project ID** such as `zaza-fragrances` or `zaza-fragrances-1a2b3`. Write it down: you need it in step C3.
4. If asked about **Gemini / AI assistance in Firebase**, leave it off (not needed) → **Continue**.
5. **Google Analytics:** switch it **off** (not needed, keeps things simple) → **Create project**.
6. Wait about 30 seconds → **Continue**. You're now on the project's home page (*Project Overview*).
   You're on the free **Spark** plan. Never click "Upgrade to Blaze" (Blaze is the paid plan). Nothing here needs it.

### B2. Turn on sign-in methods (4 min)
1. In the left menu, open **Build** (in newer layouts it may be **Security**) → **Authentication** → click **Get started**.
2. You land on the **Sign-in method** tab. Turn on three providers:

   **a) Google**
   - Click **Google** → flip **Enable** on.
   - **Public-facing name:** `Zaza` (customers see this on the Google pop-up).
   - **Support email:** choose `zazafragrancesconnect@gmail.com` → **Save**.

   **b) Email link (no password)**
   - Click **Add new provider** → **Email/Password**.
   - Flip **both** switches on: **Email/Password** *and* **Email link (passwordless sign-in)** → **Save**.
     (The email-link switch only exists inside this provider. It's easy to miss.)

   **c) Anonymous** (lets guests check out, and keeps their order if they make an account afterwards)
   - **Add new provider** → **Anonymous** → **Enable** → **Save**.

   You should now see three rows marked *Enabled*: Email/Password, Google, Anonymous.
3. Click the **Settings** tab (top of the Authentication page) → **Authorized domains** → **Add domain**.
   Type exactly `jamierox.github.io`, with **no** `https://` and **no** `/Zaza`. Click **Add**.
   (`localhost` and `…firebaseapp.com` are already there. Leave them.)

### B3. Create the database (3 min)
1. Left menu → **Build** (or **Databases & Storage**) → **Firestore Database** → **Create database**.
2. If it asks for an **edition**, pick **Standard edition**.
3. **Database ID:** leave it as `(default)`.
4. **Location:** choose **asia-south1 (Mumbai)**. ⚠️ This can't be changed later. Mumbai keeps the site fast for Indian customers → **Next**.
5. **Security rules:** choose **Start in production mode** → **Create**. Wait for the empty database screen.
6. Click the **Rules** tab at the top.
   - Delete everything in the editor.
   - Open [`firebase/firestore.rules`](../firebase/firestore.rules) on GitHub → click the **Copy raw file** icon (two overlapping squares) → paste into the editor.
   - Click **Publish**. You should see "Last published: just now".
   ⚠️ If you skip *Publish*, the site can't save orders.

### B4. Register the website and copy its config (3 min)
1. Click the **⚙ gear icon** next to *Project Overview* (top-left) → **Project settings**.
2. On the **General** tab, scroll down to **Your apps** → click the **`</>`** (Web) icon.
3. **App nickname:** `zaza-web`. Leave **"Also set up Firebase Hosting"** **unticked** (GitHub hosts the site) → **Register app**.
4. You'll see a code box with `const firebaseConfig = { … };`. Copy **only the part from `{` to `}`**. It looks like:
   ```js
   {
     apiKey: "AIzaSy…",
     authDomain: "zaza-fragrances.firebaseapp.com",
     projectId: "zaza-fragrances",
     storageBucket: "zaza-fragrances.firebasestorage.app",
     messagingSenderId: "123456789012",
     appId: "1:123456789012:web:abc123…"
   }
   ```
   Click **Continue to console**. You can find this again anytime under Project settings → Your apps.
5. **Send that block to Claude in the chat** and it will be plugged in for you.
   Or do it yourself: on GitHub open `assets/js/config.js` → pencil ✏️ icon → replace `firebase: null,` with `firebase: { …paste… },` → **Commit changes**.
   It's fine to share these keys: they're public by design, and the security rules from B3 protect the data.

### B5. Check it works (2 min, after the config is live)
1. Open **https://jamierox.github.io/Zaza/account.html** → **Continue with Google** → choose the Zaza account.
2. Open **https://jamierox.github.io/Zaza/admin.html**. You should see the admin dashboard, not "not an admin account".
3. Place a small test order from another browser or phone as a "customer". It should show up in admin, and in Firebase → Firestore Database → **Data** → `orders`.
4. The yellow "Preview mode" banner disappears from the site once Firebase is connected.

**Troubleshooting**
- *Google pop-up says "unauthorized domain":* step B2.3 is missing or has a typo.
- *Orders don't save / "Missing or insufficient permissions":* the rules weren't **Published** (B3.6).
- *Admin says "not an admin account":* you signed in with a different Google account. Sign out and use zazafragrancesconnect@gmail.com.
- *Sign-in link email doesn't arrive:* check spam. Firebase's free plan only sends a limited number of sign-in-link emails per day, so Google sign-in is the most reliable option to promote.

## C. Emails, reminders & Google Sheet backup (Apps Script): ~10 min
1. Open https://sheets.new and name the sheet **Zaza Orders**.
2. **Extensions → Apps Script**. Delete what's there and paste the contents of [`apps-script/Code.gs`](../apps-script/Code.gs).
   Then go to **⚙ Project Settings** → tick **Show "appsscript.json" manifest file**. Back in the Editor, open `appsscript.json` and replace it with [`apps-script/appsscript.json`](../apps-script/appsscript.json).
3. At the top of `Code.gs`, set `PROJECT_ID` to your Firebase project ID. Click **Save**.
4. Reload the Google Sheet. A **Zaza** menu appears → **1. Install triggers (run once)**.
   Google will ask for permission. Because this is your own script it's "unverified": click **Advanced → Go to … (unsafe) → Allow**.
5. **Zaza → Send myself a test email** to confirm emails arrive.

From now on:

| When | What happens automatically |
|---|---|
| Customer places an order | Customer gets an "order received + how to pay" email. You get a 🛍️ new-order alert. |
| Customer enters their UPI ref | You get a 💸 "verify this payment" alert |
| You change the status in **admin** | Customer is emailed for *Payment confirmed*, *Shipped* (with tracking link), *Delivered* and *Cancelled* |
| Unpaid for 24 h | One friendly reminder email |
| Unpaid for 72 h | Order auto-cancelled (customer emailed) |
| 45 days after delivery (20 ml) / 75 days (bigger) | "Running low?" reorder email, if the customer allows reminders |
| You tick a sold-out scent back in stock | Everyone who tapped "Notify me" gets a back-in-stock email the next morning |
| Gifting enquiry | Emailed to you |
| Any order change | The row in the **Orders** tab of the Sheet is updated (backup/export) |

**Zaza → Send launch / newsletter email…** sends a simple branded email to newsletter subscribers and to customers who opted in.

> Gmail limit: a free Gmail account can send about **100 emails/day** from Apps Script. That's plenty for a trial. If you outgrow it, a Google Workspace account (₹136/month) raises it to 1,500/day.

---

## D. Running the shop day-to-day
1. A 🛍️ email arrives for each new order, then a 💸 email once the customer submits their UPI reference.
2. Check your UPI app for the amount and reference. Then open **https://jamierox.github.io/Zaza/admin.html** (signed in with the Zaza Google account) and set the order to **Payment confirmed**.
   If the order shows "⚠ expected ₹…", the price was tampered with, so check before shipping.
3. Pack it, set it to **Shipped** and paste the courier tracking link. The customer is emailed.
4. When it's delivered, set it to **Delivered**. This starts the reorder reminder clock.
5. **Stock tab:** untick a scent to mark it sold out, and tick it again when it's restocked.

## E. Editing products and prices
Everything lives in [`data/products.json`](../data/products.json): names, notes, "best for", vibes, occasions, bestseller badges, and collection prices (set once per collection). Edit it on GitHub (pencil icon → Commit) and the site updates in a minute.
New product? Add an entry and a bottle image at `assets/img/products/<id>.webp` (transparent PNG/WebP, about 400 px tall).

## F. When you're ready to grow
- **Own domain** (about ₹800–1,000/yr): buy at any registrar, add a `CNAME` file containing the domain to this repo, point DNS at GitHub Pages, and add the domain under Firebase → Authorized domains. Then update `SITE_URL` in `Code.gs`.
- **Business UPI (free, recommended soon):** personal UPI IDs can hit daily-receive limits, and some apps warn on payment links to personal IDs. A free merchant UPI from *Google Pay for Business*, *PhonePe Business* or *Paytm for Business* (0% fee on UPI) fixes this. Just change `upi.id` in `config.js`.
- **Razorpay** (cards, netbanking, saved cards, auto-confirmed payments; about 2% per transaction): needs KYC. The site's checkout is built so the "Pay" step can be swapped for Razorpay Payment Links.
- **Shipping charge:** `shipping.fee` / `freeShippingAbove` in `config.js` (currently ₹60, free above ₹999). Also update the wording in `faq.html` and `policies.html` if you change it.
