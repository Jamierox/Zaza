# Zaza: Your Vibe. Bottled.

Storefront for Zaza fragrances. It's a static site on GitHub Pages: no build step, ₹0/month.

**Live:** https://jamierox.github.io/Zaza/ · **Admin:** `/admin.html` · **Owner setup:** [docs/SETUP.md](docs/SETUP.md) · **Developers start here:** [DEVELOPER.md](DEVELOPER.md)

## What's inside
| Page | Purpose |
|---|---|
| `index.html` | Home: hero, shop by vibe, bestsellers, collections, quiz and gifting CTAs |
| `shop.html` | All 24 scents with filters (collection, vibe, moment) and sort |
| `product.html?id=…` | Product detail: sizes and prices, scent bars, notes, notify-me when sold out, similar scents |
| `quiz.html` | 3-question "Find your vibe" quiz (uses the brochure's mood maps) |
| `checkout.html` | One-page guest/account checkout → UPI QR / app link → UTR confirmation → WhatsApp |
| `track.html` | Order status by order ID + phone |
| `account.html` | Sign in (Google / email link), orders and reorder, addresses, wishlist, notification prefs, delete account |
| `admin.html` | Orders dashboard, status updates (auto-emails), stock toggles, subscribers and enquiries, CSV export |
| `gifting.html`, `story.html`, `faq.html`, `policies.html` | Content and policies |

## Where to change things
- **Products and prices:** `data/products.json`
- **UPI ID, WhatsApp, email, shipping fee, Firebase keys:** `assets/js/config.js`
- **Colours and fonts:** the `:root` variables at the top of `assets/css/zaza.css`
- **Emails and reminders:** `apps-script/Code.gs` (runs in Google Apps Script)
- **Database security:** `firebase/firestore.rules`

## How it works
```
Browser (GitHub Pages)  ──►  Firebase Auth + Firestore (free)  ◄──  Apps Script every 5 min (free)
  cart in localStorage          users / orders / orderStatus          emails via Gmail, reminders,
  UPI QR + deep link            settings/stock / subscribers          Google Sheet backup
```
If `config.firebase` is `null` the site runs in **preview mode**: same UI, but orders are confirmed over WhatsApp and stored only in the visitor's browser.

## Local preview
```sh
python3 -m http.server 8000   # then open http://localhost:8000
```
