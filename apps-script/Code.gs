/**
 * ZAZA · emails, reminders & Google Sheet backup
 * ------------------------------------------------
 * Runs free inside Google Apps Script on the Zaza Gmail account.
 * - Every 5 min: sends order emails (placed, paid, shipped, delivered, cancelled),
 *   alerts you about new orders / UPI refs / gifting enquiries, mirrors orders to this Sheet.
 * - Daily: unpaid-order nudge (24h), auto-cancel unpaid (72h), "running low?" reorder
 *   reminders, back-in-stock emails.
 * - Menu "Zaza" in the Sheet: install triggers, run jobs now, send a launch/newsletter email.
 *
 * Setup: see docs/SETUP.md. Fill in SETTINGS below.
 */
const SETTINGS = {
  PROJECT_ID: 'PASTE-FIREBASE-PROJECT-ID',          // Firebase console → Project settings
  SITE_URL: 'https://jamierox.github.io/Zaza/',      // change when you get a domain
  OWNER_EMAIL: 'zazafragrancesconnect@gmail.com',    // where new-order alerts go
  WHATSAPP: '918961885952',
  UPI_ID: 'rudradeepta-1@okhdfcbank',
  UPI_NAME: 'Rudra',
  UNPAID_NUDGE_HOURS: 24,
  UNPAID_CANCEL_HOURS: 72,
  REORDER_DAYS_SMALL: 45,   // after delivery, if the order had a 20 ml
  REORDER_DAYS_LARGE: 75,   // otherwise
};

const STATUS = {
  awaiting_payment: 'Awaiting payment', payment_submitted: 'Payment being verified', paid: 'Payment confirmed',
  packed: 'Packed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};

/* ═════════════════ Menu & triggers ═════════════════ */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Zaza')
    .addItem('1. Install triggers (run once)', 'installTriggers')
    .addItem('Process new orders now', 'processPending')
    .addItem('Run daily reminders now', 'daily')
    .addSeparator()
    .addItem('Send launch / newsletter email…', 'broadcast')
    .addItem('Send myself a test email', 'testEmail')
    .addToUi();
}

function installTriggers() {
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('processPending').timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger('daily').timeBased().everyDays(1).atHour(11).inTimezone('Asia/Kolkata').create();
  processPending();
  SpreadsheetApp.getUi().alert('Done! Orders are checked every 5 minutes and reminders run daily at 11am.');
}

function testEmail() {
  send(SETTINGS.OWNER_EMAIL, 'Zaza test email', page('It works ✦', '<p>Your Zaza email automation is connected.</p>'));
  SpreadsheetApp.getUi().alert('Sent to ' + SETTINGS.OWNER_EMAIL);
}

/* ═════════════════ Every 5 minutes ═════════════════ */
function processPending() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    query('orders', [{ unaryFilter: { field: { fieldPath: 'pendingEmail' }, op: 'IS_NOT_NULL' } }]).forEach(o => {
      try {
        handleOrderEvent(o, o.pendingEmail);
        patch('orders/' + o.id, { pendingEmail: null });
        upsertSheet(o);
      } catch (e) { console.error('order ' + o.id, e); }
    });
    query('enquiries', [{ unaryFilter: { field: { fieldPath: 'pendingEmail' }, op: 'IS_NOT_NULL' } }]).forEach(e => {
      send(SETTINGS.OWNER_EMAIL, `🎁 Gifting enquiry: ${e.name} (${e.occasion}, ${e.qty || '?'} gifts)`,
        page('New gifting enquiry', table({ Name: e.name, Phone: e.phone, Email: e.email, Occasion: e.occasion, Quantity: e.qty, 'Needed by': e.date, Message: e.message }) +
          btn(`https://wa.me/91${digits(e.phone)}`, 'Reply on WhatsApp')), e.email);
      patch('enquiries/' + e._id, { pendingEmail: null });
    });
  } finally { lock.releaseLock(); }
}

function handleOrderEvent(o, ev) {
  const c = o.customer, first = (c.name || '').split(' ')[0];
  const track = SETTINGS.SITE_URL + 'track.html?id=' + o.id;
  const summary = itemsTable(o);
  switch (ev) {
    case 'placed':
      send(c.email, `Order ${o.id} received · complete your UPI payment`,
        page(`Thanks, ${first}! ✦`, `<p>We've received your order <b>${o.id}</b>. One last step: pay <b>₹${o.total}</b> by UPI to <b>${SETTINGS.UPI_NAME}</b> (${SETTINGS.UPI_ID}), then enter your UPI reference on the payment page.</p>` +
          summary + btn(SETTINGS.SITE_URL + 'checkout.html?order=' + o.id, 'Complete payment') +
          `<p style="color:#6E5F58;font-size:13px">Already paid? Ignore this. We'll confirm shortly.</p>`));
      send(SETTINGS.OWNER_EMAIL, `🛍️ New order ${o.id} · ₹${o.total} · ${c.name}`,
        page('New order', table({ Order: o.id, Name: c.name, Phone: c.phone, Email: c.email, Address: addr(o.address), Gift: o.gift ? (o.giftNote || 'yes') : 'no' }) + summary +
          btn(SETTINGS.SITE_URL + 'admin.html', 'Open admin')));
      break;
    case 'utr':
      send(SETTINGS.OWNER_EMAIL, `💸 Payment submitted · ${o.id} · ₹${o.total} · UTR ${o.utr}`,
        page('Verify this payment', `<p>Check your UPI app for <b>₹${o.total}</b> with reference <b>${o.utr}</b>, then mark the order <b>Payment confirmed</b> in admin.</p>` +
          table({ Order: o.id, Customer: c.name, Phone: c.phone }) + btn(SETTINGS.SITE_URL + 'admin.html', 'Open admin')));
      break;
    case 'paid':
      send(c.email, `Payment confirmed · order ${o.id}`,
        page('Payment confirmed ✦', `<p>Hi ${first}, we've received your payment. Your Zaza is being packed with love and will ship soon.</p>` + summary + btn(track, 'Track your order')));
      break;
    case 'shipped':
      send(c.email, `Your Zaza is on its way · ${o.id}`,
        page('It\'s on its way! 🚚', `<p>Hi ${first}, your order <b>${o.id}</b> has shipped.</p>` +
          (o.tracking ? (/^https?:/.test(o.tracking) ? btn(o.tracking, 'Track parcel') : `<p>Courier tracking: <b>${esc(o.tracking)}</b></p>`) : '') +
          summary + `<p><a href="${track}">View order status</a></p>`));
      break;
    case 'delivered':
      send(c.email, `Delivered! How's your new scent? · ${o.id}`,
        page('Delivered ✦', `<p>Hi ${first}, your Zaza has arrived. We hope it already feels like <i>you</i>.</p>
          <p>Tip: spray on pulse points and don't rub. Something not right? Reply within 48 hours with a photo and we'll fix it.</p>
          <p>We'd love to see it on you. Tag <b>@zaza.fragrances</b> on Instagram!</p>` + btn(SETTINGS.SITE_URL + 'shop.html', 'Explore more vibes')));
      break;
    case 'cancelled':
      send(c.email, `Order ${o.id} cancelled`,
        page('Order cancelled', `<p>Hi ${first}, your order <b>${o.id}</b> has been cancelled. If you paid, your refund will reach your UPI account within 5–7 working days.</p>
          <p>Questions? <a href="https://wa.me/${SETTINGS.WHATSAPP}">WhatsApp us</a>.</p>`));
      break;
  }
}

/* ═════════════════ Daily ═════════════════ */
function daily() {
  const now = Date.now(), H = 3600e3, D = 24 * H;

  // 1) unpaid nudges + auto-cancel
  query('orders', [{ fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'awaiting_payment' } } }]).forEach(o => {
    const age = now - o.createdAt.getTime();
    if (age > SETTINGS.UNPAID_CANCEL_HOURS * H) {
      patch('orders/' + o.id, { status: 'cancelled', pendingEmail: 'cancelled', updatedAt: new Date() });
      patch('orderStatus/' + o.id, { status: 'cancelled', updatedAt: new Date() });
    } else if (age > SETTINGS.UNPAID_NUDGE_HOURS * H && !o.remindedUnpaid) {
      send(o.customer.email, `Your Zaza is waiting · complete payment for ${o.id}`,
        page('Still thinking about it?', `<p>Hi ${o.customer.name.split(' ')[0]}, your order <b>${o.id}</b> is reserved, but we haven't received payment yet.</p>` +
          itemsTable(o) + btn(SETTINGS.SITE_URL + 'checkout.html?order=' + o.id, `Pay ₹${o.total} by UPI`) +
          `<p style="color:#6E5F58;font-size:13px">Unpaid orders are released after ${SETTINGS.UNPAID_CANCEL_HOURS} hours. Already paid? Reply with your UPI reference.</p>`));
      patch('orders/' + o.id, { remindedUnpaid: true });
    }
  });

  // 2) "running low?" reorder reminders
  query('orders', [{ fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'delivered' } } }]).forEach(o => {
    if (o.reorderReminded || !o.deliveredAt) return;
    const days = o.items.some(i => Number(i.size) === 20) ? SETTINGS.REORDER_DAYS_SMALL : SETTINGS.REORDER_DAYS_LARGE;
    if (now - o.deliveredAt.getTime() < days * D) return;
    if (!wantsReminders(o.uid)) { patch('orders/' + o.id, { reorderReminded: true }); return; }
    const first = o.items[0];
    send(o.customer.email, `Running low on ${first.name}?`,
      page(`Running low on ${esc(first.name)}?`, `<p>Hi ${o.customer.name.split(' ')[0]}, it's been a while since your last Zaza. If you're down to the last few sprays, restock in one tap. Or move up to a 100 ml for the best value.</p>` +
        btn(SETTINGS.SITE_URL + 'product.html?id=' + first.id, `Reorder ${first.name}`) +
        `<p><a href="${SETTINGS.SITE_URL}quiz.html">Or find a new vibe →</a></p>`));
    patch('orders/' + o.id, { reorderReminded: true });
  });

  // 3) back in stock
  restockCheck();
}

function restockCheck() {
  const props = PropertiesService.getScriptProperties();
  const before = JSON.parse(props.getProperty('soldOut') || '[]');
  const stock = getDoc('settings/stock');
  const now = (stock && stock.soldOut) || [];
  const back = before.filter(id => now.indexOf(id) < 0);
  back.forEach(id => {
    query('subscribers', [
      { fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: { stringValue: 'restock' } } },
      { fieldFilter: { field: { fieldPath: 'productId' }, op: 'EQUAL', value: { stringValue: id } } },
    ]).forEach(s => {
      if (s.notified) return;
      const name = id.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      send(s.email, `${name} is back ✦`, page(`${esc(name)} is back in stock`, `<p>You asked us to tell you first, so here it is. Stock is limited.</p>` +
        btn(SETTINGS.SITE_URL + 'product.html?id=' + id, `Shop ${name}`)));
      patch('subscribers/' + s._id, { notified: true });
    });
  });
  props.setProperty('soldOut', JSON.stringify(now));
}

/* ═════════════════ Broadcast (launches / newsletter) ═════════════════ */
function broadcast() {
  const ui = SpreadsheetApp.getUi();
  const subj = ui.prompt('Email subject', 'e.g. "Meet Brainrot: our newest Privé scent"', ui.ButtonSet.OK_CANCEL);
  if (subj.getSelectedButton() !== ui.Button.OK) return;
  const body = ui.prompt('Message', 'Plain text. Blank lines become paragraphs. A "Shop now" button is added.', ui.ButtonSet.OK_CANCEL);
  if (body.getSelectedButton() !== ui.Button.OK) return;

  const emails = {};
  query('subscribers', [{ fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: { stringValue: 'newsletter' } } }]).forEach(s => (emails[s.email.toLowerCase()] = 1));
  listAll('users').forEach(u => { if (u.email && (!u.prefs || u.prefs.launches !== false)) emails[u.email.toLowerCase()] = 1; else if (u.email) delete emails[u.email.toLowerCase()]; });
  const list = Object.keys(emails);
  const quota = MailApp.getRemainingDailyQuota();
  if (ui.alert(`Send to ${list.length} people? (Daily email quota left: ${quota})`, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;

  const html = page(esc(subj.getResponseText()), body.getResponseText().split(/\n\s*\n/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') +
    btn(SETTINGS.SITE_URL + 'shop.html', 'Shop now') +
    `<p style="color:#6E5F58;font-size:12px">You're receiving this because you signed up at Zaza. Reply "unsubscribe" to stop.</p>`);
  let sent = 0;
  list.slice(0, quota - 5).forEach(e => { send(e, subj.getResponseText(), html); sent++; });
  ui.alert(`Sent ${sent} of ${list.length}.` + (sent < list.length ? ' Run again tomorrow for the rest (Gmail daily limit).' : ''));
}

/* ═════════════════ Sheet mirror ═════════════════ */
const HEAD = ['Order', 'Created', 'Status', 'Name', 'Phone', 'Email', 'Address', 'Items', 'Total', 'UTR', 'Tracking', 'Gift note', 'Updated'];
function upsertSheet(o) {
  const ss = SpreadsheetApp.getActive(); if (!ss) return;
  const sh = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold'); }
  const row = [o.id, o.createdAt, STATUS[o.status] || o.status, o.customer.name, "'" + o.customer.phone, o.customer.email, addr(o.address),
    o.items.map(i => `${i.name} ${i.size}ml ×${i.qty}`).join(', '), o.total, o.utr || '', o.tracking || '', o.giftNote || '', new Date()];
  const ids = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), 1).getValues().map(r => r[0]);
  const at = ids.indexOf(o.id);
  if (at > 0) sh.getRange(at + 1, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
}

/* ═════════════════ Email helpers ═════════════════ */
function send(to, subject, html, replyTo) {
  if (!to) return;
  MailApp.sendEmail({ to, subject, htmlBody: html, name: 'Zaza', replyTo: replyTo || SETTINGS.OWNER_EMAIL });
}
function page(title, inner) {
  return `<div style="background:#FAF6F0;padding:28px 12px;font-family:Helvetica,Arial,sans-serif;color:#2A1F1C">
  <div style="max-width:560px;margin:0 auto;background:#FFFDF9;border:1px solid #E6D9C9;border-radius:14px;overflow:hidden">
    <div style="background:#5E0F1B;padding:22px;text-align:center"><div style="color:#C39A5B;font-size:14px">✦</div>
      <div style="font-family:Georgia,serif;font-weight:bold;font-size:32px;color:#FAF6F0;letter-spacing:-1px">zaza</div>
      <div style="color:#EADFD3;font-size:10px;letter-spacing:3px;margin-top:4px">YOUR VIBE. BOTTLED.</div></div>
    <div style="padding:26px 24px;font-size:15px;line-height:1.6"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;margin:0 0 12px">${title}</h1>${inner}</div>
    <div style="padding:16px 24px;border-top:1px solid #E6D9C9;font-size:12px;color:#6E5F58;text-align:center">
      <a href="${SETTINGS.SITE_URL}" style="color:#5E0F1B">Shop</a> · <a href="https://wa.me/${SETTINGS.WHATSAPP}" style="color:#5E0F1B">WhatsApp</a> · <a href="https://instagram.com/zaza.fragrances" style="color:#5E0F1B">Instagram</a></div>
  </div></div>`;
}
function btn(href, label) {
  return `<p style="margin:20px 0"><a href="${href}" style="display:inline-block;background:#5E0F1B;color:#FAF6F0;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${esc(label)}</a></p>`;
}
function table(obj) {
  return '<table style="border-collapse:collapse;width:100%;font-size:14px;margin:10px 0">' + Object.keys(obj).filter(k => obj[k]).map(k =>
    `<tr><td style="padding:6px 8px;color:#6E5F58;border-bottom:1px solid #EFE4D6;width:110px">${k}</td><td style="padding:6px 8px;border-bottom:1px solid #EFE4D6">${esc(obj[k])}</td></tr>`).join('') + '</table>';
}
function itemsTable(o) {
  return '<table style="border-collapse:collapse;width:100%;font-size:14px;margin:14px 0">' +
    o.items.map(i => `<tr><td style="padding:6px 0;border-bottom:1px solid #EFE4D6">${esc(i.name)} · ${i.size} ml × ${i.qty}</td><td style="text-align:right;border-bottom:1px solid #EFE4D6">₹${i.price * i.qty}</td></tr>`).join('') +
    (o.shipping ? `<tr><td style="padding:6px 0">Shipping</td><td style="text-align:right">₹${o.shipping}</td></tr>` : '') +
    `<tr><td style="padding:8px 0;font-weight:bold">Total</td><td style="text-align:right;font-weight:bold">₹${o.total}</td></tr></table>`;
}
const addr = a => [a.line1, a.line2, a.city, a.state, a.pin].filter(String).join(', ');
const digits = s => String(s || '').replace(/\D/g, '').slice(-10);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function wantsReminders(uid) {
  if (!uid) return true;
  const u = getDoc('users/' + uid);
  return !u || !u.prefs || u.prefs.reminders !== false;
}

/* ═════════════════ Firestore REST (runs as you, the project owner) ═════════════════ */
const BASE = () => `https://firestore.googleapis.com/v1/projects/${SETTINGS.PROJECT_ID}/databases/(default)/documents`;
function call(method, url, body) {
  const r = UrlFetchApp.fetch(url, { method, contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'x-goog-user-project': SETTINGS.PROJECT_ID }, payload: body ? JSON.stringify(body) : undefined });
  const code = r.getResponseCode();
  if (code === 404) return null;
  if (code >= 300) throw new Error(`Firestore ${method} ${code}: ${r.getContentText().slice(0, 300)}`);
  return JSON.parse(r.getContentText() || '{}');
}
function query(collection, filters) {
  const where = filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters } };
  const res = call('post', BASE() + ':runQuery', { structuredQuery: { from: [{ collectionId: collection }], where, limit: 500 } }) || [];
  return res.filter(x => x.document).map(x => docToObj(x.document));
}
function listAll(collection) {
  let out = [], token = '';
  do {
    const r = call('get', `${BASE()}/${collection}?pageSize=300${token ? '&pageToken=' + token : ''}`) || {};
    out = out.concat((r.documents || []).map(docToObj)); token = r.nextPageToken || '';
  } while (token);
  return out;
}
function getDoc(path) { const d = call('get', `${BASE()}/${path}`); return d ? docToObj(d) : null; }
function patch(path, obj) {
  const mask = Object.keys(obj).map(k => 'updateMask.fieldPaths=' + encodeURIComponent(k)).join('&');
  const fields = {}; Object.keys(obj).forEach(k => (fields[k] = toFs(obj[k])));
  call('patch', `${BASE()}/${path}?${mask}`, { fields });
}
function docToObj(d) {
  const o = fromFs({ mapValue: { fields: d.fields || {} } });
  o._id = d.name.split('/').pop();
  if (!o.id) o.id = o._id;
  return o;
}
function fromFs(v) {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return new Date(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromFs);
  if ('mapValue' in v) { const o = {}; Object.keys(v.mapValue.fields || {}).forEach(k => (o[k] = fromFs(v.mapValue.fields[k]))); return o; }
  return null;
}
function toFs(x) {
  if (x === null || x === undefined) return { nullValue: null };
  if (x instanceof Date) return { timestampValue: x.toISOString() };
  if (typeof x === 'boolean') return { booleanValue: x };
  if (typeof x === 'number') return Number.isInteger(x) ? { integerValue: String(x) } : { doubleValue: x };
  if (Array.isArray(x)) return { arrayValue: { values: x.map(toFs) } };
  if (typeof x === 'object') { const f = {}; Object.keys(x).forEach(k => (f[k] = toFs(x[k]))); return { mapValue: { fields: f } }; }
  return { stringValue: String(x) };
}
