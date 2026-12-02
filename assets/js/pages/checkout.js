import { boot, toast, waLink } from '../ui.js';
import { CONFIG } from '../config.js';
import { inr, esc } from '../catalog.js';
import { cart, totals, lastOrder } from '../store.js';
import { newOrderId, isLive, STATUS } from '../db.js';

const STATES = ['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal'];

const { cat, api } = await boot('checkout');
const root = document.querySelector('[data-root]');
let user = null, placing = false;

const orderParam = new URLSearchParams(location.search).get('order');
const saved = lastOrder.get();
if (orderParam && saved?.id === orderParam) { renderPay(saved); if (saved.utr) done(saved, saved.utr); }
else api.onAuth(u => { user = u; if (!placing && !root.querySelector('[data-pay]')) renderForm(); });

// ── Step 1: details ─────────────────────────────────────────
function renderForm() {
  const t = totals(cat, cart.items(), CONFIG.shipping);
  if (!t.lines.length) {
    root.innerHTML = `<div class="empty"><h1>Your bag is empty</h1><p style="margin:12px 0 20px">Let's fix that.</p><a class="btn btn-primary" href="shop.html">Shop scents</a></div>`;
    return;
  }
  const signedIn = user && !user.anon;
  const addrs = signedIn ? user.addresses || [] : [];
  const def = addrs.find(a => a.default) || addrs[0] || {};
  root.innerHTML = `
  <div class="page-head"><span class="eyebrow">Checkout</span><h1>Almost yours</h1></div>
  <div class="co">
    <form class="card-box" novalidate data-form>
      ${signedIn ? `<div class="note" style="margin-bottom:18px">Signed in as <b>${esc(user.email)}</b>. Your order will be saved to your account.</div>`
        : `<div class="note" style="margin-bottom:18px">Checking out as a guest. <a href="account.html?next=checkout">Sign in</a> to use saved addresses and see your order history.</div>`}
      <h3 style="margin-bottom:14px">Contact</h3>
      <div class="field"><label for="name">Full name</label><input id="name" name="name" autocomplete="name" required value="${esc(user?.name || def.name || '')}"></div>
      <div class="two">
        <div class="field"><label for="phone">Mobile (WhatsApp)</label><input id="phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" required pattern="[6-9][0-9]{9}" maxlength="10" placeholder="10-digit number" value="${esc(user?.phone || def.phone || '')}"><span class="hint">For delivery updates</span></div>
        <div class="field"><label for="email">Email</label><input id="email" name="email" type="email" autocomplete="email" required value="${esc(user?.email || '')}"><span class="hint">Order confirmation is sent here</span></div>
      </div>

      <h3 style="margin:10px 0 14px">Delivery address</h3>
      ${addrs.length > 1 ? `<div class="field"><label for="saved">Saved addresses</label><select id="saved" data-saved>${addrs.map((a, i) => `<option value="${i}" ${a === def ? 'selected' : ''}>${esc(a.label || 'Address')}: ${esc(a.line1)}, ${esc(a.city)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label for="line1">House / flat, street</label><input id="line1" name="line1" autocomplete="address-line1" required value="${esc(def.line1 || '')}"></div>
      <div class="field"><label for="line2">Area, landmark <span class="muted">(optional)</span></label><input id="line2" name="line2" autocomplete="address-line2" value="${esc(def.line2 || '')}"></div>
      <div class="two">
        <div class="field"><label for="pin">PIN code</label><input id="pin" name="pin" inputmode="numeric" autocomplete="postal-code" required pattern="[1-9][0-9]{5}" maxlength="6" value="${esc(def.pin || '')}"><span class="hint" data-pin-hint></span></div>
        <div class="field"><label for="city">City</label><input id="city" name="city" autocomplete="address-level2" required value="${esc(def.city || '')}"></div>
      </div>
      <div class="field"><label for="state">State</label><select id="state" name="state" autocomplete="address-level1" required><option value="">Select</option>${STATES.map(s => `<option ${s === (def.state || '') ? 'selected' : ''}>${s}</option>`).join('')}</select></div>

      <label class="check"><input type="checkbox" name="isGift" data-gift> This is a gift (we'll add a handwritten-style note and hide prices)</label>
      <div class="field" data-gift-box hidden><label for="giftNote">Gift message</label><textarea id="giftNote" name="giftNote" rows="3" maxlength="240" placeholder="Happy birthday! Smell this and think of me ✦"></textarea></div>
      ${signedIn ? `<label class="check"><input type="checkbox" name="saveAddr" checked> Save this address to my account</label>` : ''}
      <label class="check"><input type="checkbox" name="marketing" ${user?.prefs?.launches === false ? '' : 'checked'}> Email me about new launches and restocks</label>
      <input class="hp" name="website" tabindex="-1" autocomplete="off">

      <button class="btn btn-primary btn-block" style="margin-top:18px" data-place>Continue to payment · ${inr(t.total)}</button>
      <p class="muted center" style="font-size:12px;margin-top:10px">By placing this order you agree to our <a href="policies.html#terms">terms</a>. Payment by UPI only (no COD).</p>
    </form>
    <aside class="card-box summary">${summary(t)}</aside>
  </div>`;

  const f = root.querySelector('[data-form]');
  root.querySelector('[data-gift]').onchange = e => (root.querySelector('[data-gift-box]').hidden = !e.target.checked);
  root.querySelector('[data-saved]')?.addEventListener('change', e => fill(f, addrs[e.target.value]));
  f.pin.addEventListener('input', () => f.pin.value.length === 6 && lookupPin(f));
  f.phone.addEventListener('input', () => (f.phone.value = f.phone.value.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').slice(0, 10)));
  f.onsubmit = e => { e.preventDefault(); place(f, t); };
}

function summary(t, compact) {
  return `<h3 style="margin-bottom:8px">Order summary</h3>
    ${t.lines.map(l => `<div class="line" style="grid-template-columns:56px 1fr auto">
      <div class="th"><img src="${l.p.img}" alt=""></div>
      <div><b>${esc(l.p.name)}</b><small>${l.size} ml × ${l.qty}</small></div><div>${inr(l.price * l.qty)}</div></div>`).join('')}
    <div class="totals" style="margin-top:14px">
      <div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
      <div><span>Shipping</span><span>${t.shipping ? inr(t.shipping) : 'Free'}</span></div>
      <div class="grand"><span>Total</span><span>${inr(t.total)}</span></div></div>
    ${compact ? '' : '<p class="muted" style="font-size:13px;margin-top:12px">✦ Secure UPI payment · email &amp; WhatsApp updates · easy tracking</p>'}`;
}

function fill(f, a = {}) { ['line1', 'line2', 'city', 'state', 'pin'].forEach(k => (f[k].value = a[k] || '')); }

async function lookupPin(f) {
  const hint = root.querySelector('[data-pin-hint]');
  try {
    const r = await fetch(`https://api.postalpincode.in/pincode/${f.pin.value}`);
    const [d] = await r.json();
    const po = d?.PostOffice?.[0];
    if (!po) { hint.textContent = 'PIN not recognised, please double-check'; return; }
    if (!f.city.value) f.city.value = po.District;
    if (STATES.includes(po.State)) f.state.value = po.State;
    hint.textContent = `${po.District}, ${po.State}`;
  } catch { hint.textContent = ''; }
}

function validate(f) {
  let ok = true;
  f.querySelectorAll('input[required],select[required]').forEach(i => {
    const bad = !i.value.trim() || !i.checkValidity();
    i.closest('.field')?.classList.toggle('err', bad);
    if (bad && ok) { i.focus(); ok = false; }
  });
  return ok;
}

async function place(f, t) {
  if (f.website.value) return;
  if (!validate(f)) return toast('Please check the highlighted fields');
  placing = true;
  const btn = root.querySelector('[data-place]'); btn.disabled = true; btn.textContent = 'Placing order…';
  const fresh = totals(cat, cart.items(), CONFIG.shipping); // recompute from live catalogue
  const order = {
    id: newOrderId(),
    customer: { name: f.name.value.trim(), phone: f.phone.value.trim(), email: f.email.value.trim().toLowerCase() },
    address: { line1: f.line1.value.trim(), line2: f.line2.value.trim(), city: f.city.value.trim(), state: f.state.value, pin: f.pin.value.trim() },
    items: fresh.lines.map(l => ({ id: l.id, name: l.p.name, size: l.size, qty: l.qty, price: l.price })),
    subtotal: fresh.subtotal, shipping: fresh.shipping, total: fresh.total,
    gift: f.isGift.checked, giftNote: f.isGift.checked ? f.giftNote.value.trim() : '',
    marketing: f.marketing.checked,
  };
  try {
    const saved = await api.createOrder(order);
    if (user && !user.anon) {
      const patch = { name: order.customer.name, phone: order.customer.phone, prefs: { ...(user.prefs || {}), launches: order.marketing } };
      if (f.saveAddr?.checked) {
        const list = user.addresses || [];
        const same = list.some(a => a.line1 === order.address.line1 && a.pin === order.address.pin);
        if (!same) patch.addresses = [...list.map(a => ({ ...a, default: false })), { ...order.address, name: order.customer.name, phone: order.customer.phone, label: list.length ? 'Address ' + (list.length + 1) : 'Home', default: true }];
      }
      api.saveProfile(patch).catch(() => {});
    }
    if (order.marketing) api.subscribe({ email: order.customer.email, type: 'newsletter', source: 'checkout' }).catch(() => {});
    lastOrder.set({ ...order, createdAt: saved.createdAt });
    cart.clear();
    history.pushState(null, '', `?order=${order.id}`);
    renderPay({ ...order, createdAt: saved.createdAt });
  } catch (err) {
    console.error(err);
    placing = false;
    btn.disabled = false; btn.textContent = 'Try again';
    toast('Could not place the order. Please try again or WhatsApp us.');
  }
}

// ── Step 2: pay ─────────────────────────────────────────────
function upiUrl(o) {
  // Keep "@" in the UPI ID unescaped: some UPI apps reject %40.
  const e = encodeURIComponent;
  return `upi://pay?pa=${CONFIG.upi.id}&pn=${e(CONFIG.upi.payee)}&am=${o.total.toFixed(2)}&cu=INR&tn=${e(`Zaza ${o.id}`)}`;
}

function waText(o, utr) {
  const a = o.address;
  return [`Hi Zaza! I've placed order *${o.id}*`, '',
    ...o.items.map(i => `• ${i.name} ${i.size}ml × ${i.qty} = ₹${i.price * i.qty}`),
    `*Total: ₹${o.total}*`, '',
    `Name: ${o.customer.name}`, `Phone: ${o.customer.phone}`, `Email: ${o.customer.email}`,
    `Address: ${[a.line1, a.line2, a.city, a.state, a.pin].filter(Boolean).join(', ')}`,
    o.gift ? `Gift note: ${o.giftNote || '(none)'}` : null, '',
    utr ? `UPI ref (UTR): ${utr}` : 'Payment: paying by UPI now'].filter(x => x !== null).join('\n');
}

function renderPay(o) {
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  root.innerHTML = `
  <div class="pay" data-pay>
    <span class="eyebrow">Order placed ✦</span>
    <h1 style="font-size:clamp(30px,5vw,44px);margin:6px 0">One last step: pay by UPI</h1>
    <p class="muted">Order <span class="oid">${o.id}</span> · a confirmation has been ${isLive ? 'emailed to you' : 'saved'}.</p>
    <div class="amount" style="margin:18px 0 6px">${inr(o.total)}</div>
    <p class="muted" style="font-size:14px;margin-bottom:16px">to <b>${esc(CONFIG.upi.payee)}</b> · ${esc(CONFIG.upi.id)}</p>
    <div class="stack">
      ${mobile ? `<a class="btn btn-primary btn-block" href="${upiUrl(o)}">Pay ${inr(o.total)} with a UPI app</a><p class="muted" style="font-size:13px">Opens GPay, PhonePe, Paytm or your bank app with the amount filled in.</p>` : ''}
      <div><div class="qr" data-qr aria-label="UPI QR code"></div><p class="muted" style="font-size:13px;margin-top:8px">${mobile ? 'Or scan' : 'Scan'} with any UPI app. The amount is pre-filled.</p></div>
      <button class="btn btn-ghost btn-sm" data-copy style="justify-self:center">Copy UPI ID</button>
    </div>

    <form class="card-box" style="margin-top:24px;text-align:left" data-utr>
      <h3>Paid? Confirm it here</h3>
      <p class="muted" style="font-size:14px;margin:6px 0 14px">Enter the 12-digit UPI reference number (UTR) from your payment app so we can match your payment quickly.</p>
      <div class="field"><label for="utr">UPI reference / UTR</label><input id="utr" name="utr" inputmode="numeric" required minlength="6" maxlength="22" placeholder="e.g. 412345678901"></div>
      <button class="btn btn-primary btn-block">I've paid, confirm my order</button>
    </form>
    <div data-after></div>
    <p class="muted" style="font-size:13px;margin-top:22px">Trouble paying? <a target="_blank" rel="noopener" href="${waLink(waText(o))}">WhatsApp us</a> and we'll sort it out.</p>
  </div>`;

  const draw = () => {
    if (!window.qrcode) return setTimeout(draw, 100);
    const qr = window.qrcode(0, 'M'); qr.addData(upiUrl(o)); qr.make();
    root.querySelector('[data-qr]').innerHTML = qr.createSvgTag({ cellSize: 5, margin: 0, scalable: true });
  };
  draw();
  root.querySelector('[data-copy]').onclick = () => navigator.clipboard?.writeText(CONFIG.upi.id).then(() => toast('UPI ID copied'));
  root.querySelector('[data-utr]').onsubmit = async e => {
    e.preventDefault();
    const utr = e.target.utr.value.replace(/\s/g, '');
    if (utr.length < 6) return toast('Please enter the UPI reference number');
    try { await api.submitUtr(o.id, utr); } catch (err) { console.warn(err); }
    lastOrder.set({ ...o, utr, status: 'payment_submitted' });
    done(o, utr);
  };
}

function done(o, utr) {
  root.querySelector('[data-utr]').remove();
  root.querySelector('[data-after]').innerHTML = `
    <div class="card-box" style="margin-top:24px;text-align:left">
      <p class="script">Thank you!</p>
      <h3 style="margin:8px 0">We're verifying your payment</h3>
      <p class="muted">${STATUS.payment_submitted}. We'll ${isLive ? 'email you' : 'message you'} once it's confirmed and again when it ships.</p>
      ${isLive ? '' : `<p class="note" style="margin-top:14px"><b>Important:</b> tap below to send your order to us on WhatsApp. This confirms it.</p>`}
      <div class="stack" style="margin-top:16px">
        <a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="${waLink(waText(o, utr))}">${isLive ? 'Also send a copy on WhatsApp' : 'Send my order on WhatsApp'}</a>
        <a class="btn btn-ghost btn-block" href="track.html?id=${o.id}">Track this order</a>
        ${user && !user.anon ? '' : `<a class="btn btn-ghost btn-block" href="account.html">Save my details for next time</a>`}
      </div>
    </div>`;
}
