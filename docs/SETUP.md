# Zaza: setup guide (≈20 minutes, all free)

The website already works in **preview mode**: customers can browse, add to bag, check out and pay by UPI. Each order is then sent to you as a pre-filled WhatsApp message.

Complete parts B and C to switch on **accounts, order history, the admin dashboard, automatic emails and reminders**. Do every step while signed in to **zazafragrancesconnect@gmail.com**.

---

## A. Website (GitHub Pages) ✅ already done
Your site: **https://jamierox.github.io/Zaza/**
- Repo → Settings → Pages → *Deploy from a branch* → `claude/amazing-albattani-7y2cuw` (or `main` once merged) → `/ (root)`.
- Every push updates the site within about a minute.

## B. Firebase (accounts + database): ~10 min
1. Go to https://console.firebase.google.com → **Add project** → name it `zaza-fragrances` → you can switch off Google Analytics → **Create**. The free *Spark* plan needs no card.
2. **Build → Authentication → Get started → Sign-in method**, and enable:
   - **Google** (pick the Zaza email as the support email)
   - **Email/Password** → also switch on **Email link (passwordless sign-in)**
   - **Anonymous** (lets guests check out and keep their order when they later sign up)
3. **Authentication → Settings → Authorized domains → Add domain** → `jamierox.github.io` (and later your own domain).
4. **Build → Firestore Database → Create database** → location **asia-south1 (Mumbai)** → *Start in production mode*.
   Then open the **Rules** tab, replace everything with the contents of [`firebase/firestore.rules`](../firebase/firestore.rules) and click **Publish**.
5. **⚙ Project settings → General → Your apps → `</>` (Web)** → nickname `zaza-web` → *Register app*.
   Copy the `firebaseConfig = { … }` object and either send it to Claude or paste it into [`assets/js/config.js`](../assets/js/config.js):
   ```js
   firebase: {
     apiKey: "…", authDomain: "zaza-fragrances.firebaseapp.com", projectId: "zaza-fragrances",
     storageBucket: "…", messagingSenderId: "…", appId: "…"
   },
   ```
   These keys are meant to be public. The security rules are what protect your data.
6. Note your **Project ID** (shown on the same page). You need it in step C3.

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
- **Shipping charge:** set `shipping.fee` / `freeShippingAbove` in `config.js` (currently free).
