# Zaza: developer guide

Everything you need to pick up the Zaza website and change it. For setting up the Firebase and email services (owner tasks), see [docs/SETUP.md](docs/SETUP.md).

- **Live site:** https://jamierox.github.io/Zaza/ (GitHub Pages)
- **Working branch:** `claude/amazing-albattani-7y2cuw`, which is what Pages currently serves
- **Stack:** plain HTML + CSS + vanilla JavaScript (ES modules). **No build step, no npm, no framework.** Firebase (Auth + Firestore) for accounts and orders, and Google Apps Script for emails.

---

## 1. Quick start
```sh
git clone https://github.com/jamierox/Zaza.git
cd Zaza
git checkout claude/amazing-albattani-7y2cuw
python3 -m http.server 8000        # or: npx serve .
# open http://localhost:8000
```
Pages must be served over HTTP. Opening `index.html` as a file won't work, because ES modules and `fetch()` need a server.

With `firebase: null` in `assets/js/config.js` the site runs in **preview mode**: same UI, but orders/accounts are stored in the browser's localStorage and orders are confirmed over WhatsApp. That's the easiest way to develop. To test against the real backend, keep the live Firebase config. `localhost` is already an authorised domain in Firebase.

---

## 2. How it fits together
```
 Browser (GitHub Pages, static)
 ├─ data/products.json ─────────── catalogue + prices (single source of truth)
 ├─ localStorage ───────────────── cart, wishlist, last order
 └─ assets/js/db.js ─┬─ db-local.js     (preview mode)
                     └─ db-firebase.js  (live mode) ──► Firebase Auth + Firestore
                                                            ▲
 Google Apps Script (apps-script/Code.gs, runs on the Zaza Gmail) ─┘
   every 5 min: emails for new orders / status changes, Sheet backup
   daily:       unpaid nudge (24h), auto-cancel (72h), reorder reminders, back-in-stock
```

**Firestore collections** (security in `firebase/firestore.rules`):
| Collection | Who reads | Who writes | Notes |
|---|---|---|---|
| `users/{uid}` | owner, admin | owner (not anonymous) | profile, addresses, wishlist, prefs |
| `orders/{id}` | owner, admin | create: any signed-in user, incl. anonymous guests; update: owner may only add the UTR; admin anything | full order incl. address |
| `orderStatus/{id}` | anyone (get by ID) | created with the order; admin updates | no personal data; used by Track page (checked with phone last 4) |
| `settings/stock` | anyone | admin | `{ soldOut: [productId] }` |
| `subscribers`, `enquiries` | admin | anyone (create only) | newsletter / restock sign-ups, gifting enquiries |

**Order lifecycle:** `awaiting_payment` → `payment_submitted` (customer enters UTR) → `paid` → `packed` → `shipped` → `delivered` (or `cancelled`).
The `pendingEmail` field on an order is the "outbox": the site sets it (`placed`, `utr`, `paid`, `shipped`, …), Apps Script sends the email and resets it to `null`.

**Guest checkout** signs the customer in *anonymously*. If they later sign in with Google or an email link, the anonymous account is *linked*, so their order history stays with them.

---

## 3. File map
| Path | What it is |
|---|---|
| `index.html`, `shop.html`, `product.html`, `quiz.html`, `checkout.html`, `track.html`, `account.html`, `admin.html`, `gifting.html` | Pages. Each loads one script from `assets/js/pages/` with the same name |
| `story.html`, `faq.html`, `policies.html` | Content pages (use `assets/js/pages/static.js`) |
| `404.html` | Standalone not-found page |
| `assets/css/zaza.css` | The whole design system. Colours/fonts are CSS variables in `:root` at the top |
| `assets/js/config.js` | **Settings:** UPI ID, shipping fee, WhatsApp, email, admin emails, Firebase config |
| `assets/js/ui.js` | `boot()` (call it first on every page: it renders header/footer/cart drawer and loads catalogue + backend), `card()` product card, `bars()` scent bars, `openCart()`, `toast()`, `waLink()`, `timeline()` |
| `assets/js/store.js` | Cart and wishlist (localStorage), `totals()`, which always recomputes from catalogue prices |
| `assets/js/catalog.js` | Loads `data/products.json`, adds `prices/sizes/from/img/url` to each product, plus `inr()`, `esc()`, `similar()` |
| `assets/js/db.js` | Chooses the backend, plus `newOrderId()`, `STATUS`, `FLOW` |
| `assets/js/db-local.js` / `db-firebase.js` | The two backends. **Same method names**: if you add a method to one, add it to the other |
| `assets/vendor/qrcode.js` | QR code generator (MIT), used on the payment screen |
| `assets/img/products/<id>.webp` | Transparent bottle images, named by product id |
| `data/products.json` | Products, collections + prices, vibes, occasions, quiz mood maps |
| `firebase/firestore.rules` | Database security rules (paste into Firebase console → Firestore → Rules → Publish) |
| `firebase/rules.test.mjs` | Automated tests for the rules (see §6) |
| `apps-script/Code.gs`, `appsscript.json` | Email/reminder automation (pasted into the Apps Script editor attached to the "Zaza Orders" Google Sheet) |
| `manifest.webmanifest`, `assets/img/icon*.{svg,png}`, `assets/img/og.jpg` | Home-screen icon and link-preview image |

---

## 4. Common tasks
**Add a product**
1. Add an entry to `products` in `data/products.json`:
   ```json
   { "id": "new-scent", "name": "New Scent", "collection": "more-moods", "family": "Woody Amber",
     "notes": ["Note 1", "Note 2", "Note 3"], "bestFor": "Evenings, dates",
     "vibes": ["woody"], "occasions": ["date", "party"], "bestseller": false }
   ```
   `vibes` keys and `occasions` keys must match the ones defined at the top of the same file. The price comes from the collection.
2. Add `assets/img/products/new-scent.webp` (transparent background, about 350×420 px).
3. Optional: add it to `moodMap` so the quiz can recommend it.

**Change prices:** edit `collections.<id>.prices` in `data/products.json`. Then update the price text in `shop.html` (page subtitle) and `faq.html`.

**Shipping / UPI / contact:** `assets/js/config.js`. If you change shipping, also update the wording in `faq.html` and `policies.html`.

**Colours / fonts:** the `:root` variables at the top of `assets/css/zaza.css`. Collection accents are `--her`, `--his`, `--uni` and `--prive`.

**Add a page:** copy the `<head>` from `story.html` (fonts, CSS, manifest), set `<body data-page="…">` and load `assets/js/pages/static.js`. Or write your own page script that starts with `const { cat, api } = await boot('key');`. Add it to `NAV` in `ui.js` if it should be in the menu.

**Add an order status:** add it to `STATUS` (and to `FLOW` if it's a step) in `assets/js/db.js`, give it a `.status.<name>` colour in the CSS, add it to `EMAIL_ON` in `db-firebase.js` if it should email the customer, and add a matching `case` in `handleOrderEvent` in `apps-script/Code.gs`.

**Change email wording:** `handleOrderEvent()` and `daily()` in `apps-script/Code.gs`. Then paste the file into the Apps Script editor again. The script is not deployed from GitHub automatically.

---

## 5. Conventions and gotchas
- **Use relative links only** (`shop.html`, not `/shop.html`). The site lives under `/Zaza/` on GitHub Pages. The only exception is `404.html`, which hard-codes `/Zaza/`.
- **Never trust prices from the browser.** `totals()` recomputes from the catalogue, the rules require `total == subtotal + shipping`, and the admin page flags any order whose total doesn't match the catalogue ("⚠ expected ₹…").
- **If you add fields to an order, profile, subscriber or enquiry,** add them to the matching `keys().hasOnly([...])` list in `firestore.rules`. Otherwise writes will be rejected.
- **The admin email appears in two places:** `CONFIG.admins` in `config.js` and `isAdmin()` in `firestore.rules`.
- **The UPI deep link keeps `@` unescaped** (`upiUrl()` in `assets/js/pages/checkout.js`). Some UPI apps reject `%40`.
- **Hidden UI** (toast, sticky buy bar) must use `visibility:hidden`, not just an off-screen transform. iOS Safari draws content under its see-through toolbar, so off-screen elements can peek out.
- **Images with `width`/`height` attributes need `height:auto` (or `width:auto`) in CSS** to avoid stretching.
- **Escape all user and data text** with `esc()` before putting it into `innerHTML`.
- There's no bundler, so imports must include the `.js` extension.

---

## 6. Testing
**Manual (before every push).** Run `python3 -m http.server`, then on a phone-sized window (390 px) and desktop:
- Home → shop filters → product page (size change, add to bag) → bag (quantities, free-shipping meter) → checkout → payment screen (QR shows, amount correct) → enter a UTR → Track page shows the order → admin page lists it → change the status → the Track page updates.
- Quiz: complete it and check the recommendations make sense.
- No horizontal scrolling on a phone, and no errors in the browser console.

**Security rules (after any change to `firestore.rules`):**
```sh
cd firebase
npm install            # one-time; needs Java installed for the emulator
npm test               # runs rules.test.mjs in the Firestore emulator; all lines should say PASS
```
Add a test case to `rules.test.mjs` for any new rule.

**Apps Script:** in the Google Sheet use the **Zaza** menu → *Process new orders now* / *Run daily reminders now* / *Send myself a test email*. Check errors under Apps Script → *Executions*.

---

## 7. Deploying
- **Website:** commit and push to the branch Pages serves (`claude/amazing-albattani-7y2cuw`). It goes live in about a minute. To serve `main` instead, merge the branch and switch the branch under repo Settings → Pages.
- **Database rules:** paste `firebase/firestore.rules` into Firebase console → Firestore → Rules → **Publish**. Or, if you use the Firebase CLI, run `firebase deploy --only firestore:rules`.
- **Apps Script:** paste the updated `Code.gs` into the editor and **Save**. The triggers keep running.
- **Custom domain (later):** add a `CNAME` file with the domain, configure DNS for GitHub Pages, add the domain to Firebase → Authentication → Authorized domains, and update `SITE_URL` in `Code.gs`.

---

## 8. Access checklist (owner gives these; never share passwords)
| What | How to give access |
|---|---|
| **Code** (GitHub) | github.com/jamierox/Zaza → **Settings → Collaborators → Add people** → their GitHub username (role: Write) |
| **Database & sign-in** (Firebase) | Firebase console → ⚙ **Project settings → Users and permissions → Add member** → their Google email, role **Editor** |
| **Emails & order sheet** (Apps Script) | Open the "Zaza Orders" Google Sheet → **Share** → their email as **Editor**. This also gives access to the attached script |
| **Admin page** | Only if they need to manage orders: add their Google email to `CONFIG.admins` in `config.js` **and** to `isAdmin()` in `firestore.rules`, then re-publish the rules |

The Firebase web config in `config.js` is public by design and safe to have in the repo. There are no secret keys in this repository. Emails are sent by Apps Script running as the Zaza Gmail account, so no email passwords or API keys are involved anywhere.
