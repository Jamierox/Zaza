import { boot, card, toast, timeline } from '../ui.js';
import { inr, esc } from '../catalog.js';
import { cart, wish } from '../store.js';
import { STATUS, isLive } from '../db.js';

const { cat, api } = await boot('account');
const root = document.querySelector('[data-root]');
const next = new URLSearchParams(location.search).get('next');
let user = null;

await api.completeEmailLink().catch(e => toast('That sign-in link has expired. Please request a new one.'));
api.onAuth(u => {
  user = u;
  if (u && !u.anon && next === 'checkout') return (location.href = 'checkout.html');
  u && !u.anon ? renderAccount() : renderSignIn();
});
window.addEventListener('hashchange', () => user && !user.anon && renderAccount());
window.addEventListener('zaza:store', () => location.hash === '#wishlist' && user && !user.anon && renderAccount());

// ── Signed out ─────────────────────────────────────────────
function renderSignIn() {
  const w = wish.ids().map(id => cat.byId[id]).filter(Boolean);
  root.innerHTML = `
  <div class="pay" style="text-align:left;max-width:480px">
    <span class="eyebrow">Your Zaza account</span>
    <h1 style="font-size:clamp(32px,5vw,46px);margin:6px 0 10px">Sign in or create an account</h1>
    <p class="muted" style="margin-bottom:20px">Save addresses for 15-second checkout, see every order and its status, keep your wishlist on every device, and choose the reminders you want. No password needed.</p>
    <div class="card-box stack">
      <button class="btn btn-ghost btn-block" data-google ${isLive ? '' : 'disabled title="Available once Firebase is connected"'}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.8-6A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>
        Continue with Google</button>
      <div class="center muted" style="font-size:13px">or</div>
      <form data-email class="stack">
        <div class="field" style="margin:0"><label for="em">Email</label><input id="em" type="email" name="email" required autocomplete="email"></div>
        <button class="btn btn-primary btn-block">${isLive ? 'Email me a sign-in link' : 'Continue (preview)'}</button>
      </form>
      <p class="muted" style="font-size:12px">By continuing you agree to our <a href="policies.html#terms">terms</a> and <a href="policies.html#privacy">privacy policy</a>.</p>
    </div>
  </div>
  ${w.length ? `<section style="padding-top:0"><h2 style="margin-bottom:16px" id="wishlist">Your wishlist</h2><div class="grid g4">${w.map(p => card(p)).join('')}</div></section>` : ''}`;

  root.querySelector('[data-google]').onclick = async () => {
    try { await api.signInGoogle(); toast('Welcome to Zaza ✦'); } catch (e) { if (e.code !== 'auth/popup-closed-by-user') toast(e.message || 'Sign-in failed'); }
  };
  root.querySelector('[data-email]').onsubmit = async e => {
    e.preventDefault();
    const email = e.target.email.value.trim();
    try {
      const r = await api.sendEmailLink(email);
      if (r.sent) root.querySelector('[data-email]').innerHTML = `<div class="note">✉️ Check <b>${esc(email)}</b> and tap the link to sign in. You can close this tab.</div>`;
    } catch (err) { toast(err.message || 'Could not send link'); }
  };
}

// ── Signed in ──────────────────────────────────────────────
const TABS = [['orders', 'Orders'], ['addresses', 'Addresses'], ['wishlist', 'Wishlist'], ['settings', 'Profile & notifications']];

async function renderAccount() {
  const tab = TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : 'orders';
  root.innerHTML = `
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap">
      <div><span class="eyebrow">My account</span><h1>Hi${user.name ? ', ' + esc(user.name.split(' ')[0]) : ''} ✦</h1><p class="muted">${esc(user.email)}</p></div>
      <button class="btn btn-ghost btn-sm" data-out>Sign out</button>
    </div>
    <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div data-panel><p class="muted">Loading…</p></div>`;
  root.querySelector('[data-out]').onclick = () => api.signOut();
  root.querySelectorAll('[data-tab]').forEach(b => (b.onclick = () => (location.hash = b.dataset.tab)));
  const panel = root.querySelector('[data-panel]');
  ({ orders, addresses, wishlist: wishTab, settings })[tab](panel);
}

async function orders(panel) {
  const list = await api.myOrders().catch(() => []);
  if (!list.length) { panel.innerHTML = `<div class="empty"><p class="script">No orders yet</p><p style="margin:10px 0 18px">Your first signature scent is a click away.</p><a class="btn btn-primary" href="shop.html">Shop now</a></div>`; return; }
  panel.innerHTML = `<div class="olist">${list.map(o => `
    <div class="ocard">
      <div class="top"><div><span class="oid">${o.id}</span> <span class="muted" style="font-size:13px">· ${new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div><span class="status ${o.status}">${STATUS[o.status]}</span></div>
      <p>${o.items.map(i => `${esc(i.name)} ${i.size} ml × ${i.qty}`).join(' · ')}</p>
      <p class="muted" style="font-size:14px">${inr(o.total)} · to ${esc(o.address.city)}</p>
      <details style="margin-top:8px"><summary class="muted" style="cursor:pointer;font-size:14px">Status &amp; details</summary>${timeline(o.status)}
        ${o.tracking ? `<p>Courier: ${/^https?:/.test(o.tracking) ? `<a target="_blank" rel="noopener" href="${esc(o.tracking)}">track parcel →</a>` : esc(o.tracking)}</p>` : ''}
        ${o.utr ? `<p class="muted" style="font-size:13px">UPI ref: ${esc(o.utr)}</p>` : ''}</details>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
        <button class="btn btn-primary btn-sm" data-reorder="${o.id}">Reorder</button>
        ${o.status === 'awaiting_payment' ? `<a class="btn btn-ghost btn-sm" href="track.html?id=${o.id}">Pay / track</a>` : ''}
      </div>
    </div>`).join('')}</div>`;
  panel.querySelectorAll('[data-reorder]').forEach(b => (b.onclick = () => {
    const o = list.find(x => x.id === b.dataset.reorder);
    o.items.forEach(i => cat.byId[i.id] && cart.add(i.id, i.size, i.qty));
    location.href = 'checkout.html';
  }));
}

function addresses(panel) {
  const list = user.addresses || [];
  panel.innerHTML = `
    <div class="olist">${list.map((a, i) => `
      <div class="ocard"><div class="top"><b>${esc(a.label || 'Address')}${a.default ? ' <span class="badge">Default</span>' : ''}</b>
        <span><button class="btn btn-ghost btn-sm" data-def="${i}" ${a.default ? 'hidden' : ''}>Make default</button> <button class="btn btn-ghost btn-sm" data-del="${i}">Delete</button></span></div>
        <p>${esc(a.name || '')}${a.phone ? ' · ' + esc(a.phone) : ''}</p>
        <p class="muted">${[a.line1, a.line2, a.city, a.state, a.pin].filter(Boolean).map(esc).join(', ')}</p></div>`).join('') || '<p class="muted">No saved addresses yet. They are saved automatically at checkout, or add one below.</p>'}</div>
    <form class="card-box" style="margin-top:20px" data-add-addr>
      <h3 style="margin-bottom:12px">Add an address</h3>
      <div class="two"><div class="field"><label>Label</label><input name="label" placeholder="Home, Work, Mom's place…"></div><div class="field"><label>Recipient name</label><input name="name" required value="${esc(user.name || '')}"></div></div>
      <div class="two"><div class="field"><label>Phone</label><input name="phone" required inputmode="numeric" maxlength="10" value="${esc(user.phone || '')}"></div><div class="field"><label>PIN code</label><input name="pin" required inputmode="numeric" maxlength="6"></div></div>
      <div class="field"><label>House / flat, street</label><input name="line1" required></div>
      <div class="field"><label>Area, landmark</label><input name="line2"></div>
      <div class="two"><div class="field"><label>City</label><input name="city" required></div><div class="field"><label>State</label><input name="state" required></div></div>
      <button class="btn btn-primary">Save address</button>
    </form>`;
  const save = async addrs => { user = await api.saveProfile({ addresses: addrs }); toast('Saved'); renderAccount(); };
  panel.querySelectorAll('[data-del]').forEach(b => (b.onclick = () => save(list.filter((_, i) => i !== Number(b.dataset.del)))));
  panel.querySelectorAll('[data-def]').forEach(b => (b.onclick = () => save(list.map((a, i) => ({ ...a, default: i === Number(b.dataset.def) })))));
  panel.querySelector('[data-add-addr]').onsubmit = e => {
    e.preventDefault();
    const a = Object.fromEntries(new FormData(e.target));
    save([...list.map(x => ({ ...x, default: list.length ? x.default : false })), { ...a, label: a.label || 'Address', default: !list.length }]);
  };
}

function wishTab(panel) {
  const w = wish.ids().map(id => cat.byId[id]).filter(Boolean);
  panel.innerHTML = w.length ? `<div class="grid g4">${w.map(p => card(p)).join('')}</div>` : `<div class="empty"><p class="script">Nothing saved yet</p><p style="margin:10px 0 18px">Tap the ♥ on any scent to save it here.</p><a class="btn btn-primary" href="shop.html">Browse scents</a></div>`;
}

function settings(panel) {
  const p = user.prefs || {};
  panel.innerHTML = `
    <form class="card-box" data-prof style="max-width:620px">
      <h3 style="margin-bottom:12px">Profile</h3>
      <div class="two"><div class="field"><label>Name</label><input name="name" value="${esc(user.name || '')}"></div><div class="field"><label>Mobile (WhatsApp)</label><input name="phone" inputmode="numeric" maxlength="10" value="${esc(user.phone || '')}"></div></div>
      <div class="field"><label>Email</label><input value="${esc(user.email)}" disabled></div>
      <h3 style="margin:16px 0 8px">Notifications</h3>
      <label class="check"><input type="checkbox" name="orders" ${p.orders !== false ? 'checked' : ''}> Order updates (confirmation, shipping, delivery)</label>
      <label class="check"><input type="checkbox" name="reminders" ${p.reminders !== false ? 'checked' : ''}> Reminders (payment pending, "running low?" refill nudges)</label>
      <label class="check"><input type="checkbox" name="launches" ${p.launches !== false ? 'checked' : ''}> New launches, restocks &amp; offers</label>
      <h3 style="margin:16px 0 8px">Payment</h3>
      <p class="muted" style="font-size:14px">We never store card or bank details. You pay securely by UPI on each order${isLive ? '' : ''}. Saved cards will arrive with our card-payment partner.</p>
      <button class="btn btn-primary" style="margin-top:16px">Save changes</button>
    </form>
    <div class="card-box" style="max-width:620px;margin-top:20px">
      <h3>Delete my account</h3>
      <p class="muted" style="font-size:14px;margin:6px 0 12px">Removes your profile, addresses and wishlist. Order records are kept as required for tax purposes.</p>
      <button class="btn btn-ghost btn-sm" data-delete style="border-color:var(--err);color:var(--err)">Delete account</button>
    </div>`;
  panel.querySelector('[data-prof]').onsubmit = async e => {
    e.preventDefault(); const f = e.target;
    user = await api.saveProfile({ name: f.name.value.trim(), phone: f.phone.value.trim(), prefs: { orders: f.orders.checked, reminders: f.reminders.checked, launches: f.launches.checked } });
    toast('Saved ✦');
  };
  panel.querySelector('[data-delete]').onclick = async () => {
    if (!confirm('Delete your Zaza account? This cannot be undone.')) return;
    try { await api.deleteAccount(); toast('Account deleted'); } catch (e) { toast('Please sign in again, then retry.'); }
  };
}
