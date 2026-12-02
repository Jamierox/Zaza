// Shared chrome (header, footer, cart drawer, toasts) + product card rendering.
import { CONFIG } from './config.js';
import { loadCatalog, inr, esc } from './catalog.js';
import { cart, wish, totals } from './store.js';
import { db, isLive, STATUS, FLOW } from './db.js';

const ICON = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  menu: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  wa: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.6.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .1-1.2c0-.1-.2-.2-.4-.3z"/></svg>',
};
export { ICON };

const NAV = [
  ['shop', 'shop.html', 'Shop'],
  ['quiz', 'quiz.html', 'Find your vibe'],
  ['gifting', 'gifting.html', 'Gifting'],
  ['story', 'story.html', 'Our story'],
  ['track', 'track.html', 'Track order'],
];

export const waLink = text => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;

let CAT, API, SOLD = new Set();

export async function boot(active = '') {
  renderChrome(active);
  [CAT, API] = await Promise.all([loadCatalog(), db()]);
  try { SOLD = new Set(await API.getSoldOut()); } catch {}
  wireGlobal();
  updateCounts();
  window.addEventListener('zaza:store', () => { updateCounts(); if (drawer().classList.contains('open')) renderCart(); });
  API.onAuth(u => {
    document.querySelectorAll('[data-acct-label]').forEach(el => (el.textContent = u && !u.anon ? 'Account' : 'Sign in'));
  });
  return { cat: CAT, api: API, sold: SOLD };
}

function renderChrome(active) {
  const links = NAV.map(([k, h, t]) => `<a href="${h}"${k === active ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  document.body.insertAdjacentHTML('afterbegin', `
    ${isLive ? '' : '<div class="preview-banner">Preview mode: orders are confirmed with us on WhatsApp.</div>'}
    <div class="announce">${CONFIG.shipping.freeShippingAbove != null ? `Free shipping on orders above ${inr(CONFIG.shipping.freeShippingAbove)} · ` : ''}<a href="quiz.html">Not sure? Take the vibe quiz →</a></div>
    <header class="header">
      <div class="wrap">
        <button class="icon-btn menu-btn" aria-label="Menu" aria-expanded="false" data-menu>${ICON.menu}</button>
        <a class="logo" href="index.html" aria-label="Zaza home">zaza</a>
        <nav class="nav" aria-label="Main">${links}</nav>
        <div class="hdr-actions">
          <a class="icon-btn" href="account.html" aria-label="Account"><span class="sr-only" data-acct-label>Sign in</span>${ICON.user}</a>
          <a class="icon-btn" href="account.html#wishlist" aria-label="Wishlist">${ICON.heart}<span class="count" data-wish-count></span></a>
          <button class="icon-btn" aria-label="Open bag" data-open-cart>${ICON.bag}<span class="count" data-cart-count></span></button>
        </div>
      </div>
      <nav class="mobile-nav" aria-label="Mobile">${links}<a href="account.html">My account</a></nav>
    </header>`);

  document.body.insertAdjacentHTML('beforeend', `
    <footer class="footer">
      <div class="wrap">
        <div class="cols">
          <div><a class="logo" href="index.html">zaza</a><p style="margin-top:14px;opacity:.8">Your vibe, bottled. Fragrances for every version of you. Made in India.</p></div>
          <div><h4>Shop</h4><a href="shop.html?c=her-era">Her Era</a><a href="shop.html?c=his-era">His Era</a><a href="shop.html?c=more-moods">More Moods</a><a href="shop.html?c=prive">The Privé Edit</a><a href="gifting.html">Gifting</a></div>
          <div><h4>Help</h4><a href="track.html">Track order</a><a href="faq.html">FAQ</a><a href="policies.html#shipping">Shipping</a><a href="policies.html#returns">Returns</a><a href="policies.html#privacy">Privacy</a></div>
          <div><h4>Stay in the loop</h4><p style="opacity:.8">New launches, restocks and the occasional treat. No spam.</p>
            <form data-newsletter><input type="email" name="email" required placeholder="Your email" aria-label="Email"><input class="hp" name="website" tabindex="-1" autocomplete="off"><button class="btn btn-light btn-sm">Join</button></form>
            <a href="https://instagram.com/${CONFIG.instagram}" target="_blank" rel="noopener" style="margin-top:12px">Instagram @${CONFIG.instagram}</a>
            <a href="${waLink('Hi Zaza!')}" target="_blank" rel="noopener">WhatsApp +${CONFIG.whatsapp.slice(0, 2)} ${CONFIG.whatsapp.slice(2)}</a>
            <a href="mailto:${CONFIG.email}">${CONFIG.email}</a>
          </div>
        </div>
        <div class="legal"><span>© ${new Date().getFullYear()} Zaza Fragrances</span><span><a style="display:inline" href="policies.html#terms">Terms</a> · <a style="display:inline" href="policies.html#privacy">Privacy</a></span></div>
      </div>
    </footer>
    <a class="wa-float" href="${waLink('Hi Zaza! I have a question.')}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${ICON.wa}</a>
    <div class="scrim" data-scrim></div>
    <aside class="drawer" aria-label="Your bag" data-drawer>
      <div class="drawer-head"><h3>Your bag</h3><button class="icon-btn" aria-label="Close bag" data-close-cart style="font-size:26px">×</button></div>
      <div class="drawer-body" data-cart-body></div>
      <div class="drawer-foot" data-cart-foot></div>
    </aside>
    <div class="toast" role="status" aria-live="polite" data-toast></div>`);
}

const drawer = () => document.querySelector('[data-drawer]');
export function openCart() { renderCart(); drawer().classList.add('open'); document.querySelector('[data-scrim]').classList.add('open'); }
export function closeCart() { drawer().classList.remove('open'); document.querySelector('[data-scrim]').classList.remove('open'); }

let toastT;
export function toast(msg) {
  const t = document.querySelector('[data-toast]');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

function updateCounts() {
  const c = cart.count(), w = wish.ids().length;
  document.querySelectorAll('[data-cart-count]').forEach(e => { e.textContent = c || ''; e.dataset.n = c; });
  document.querySelectorAll('[data-wish-count]').forEach(e => { e.textContent = w || ''; e.dataset.n = w; });
  document.querySelectorAll('[data-wish]').forEach(b => b.setAttribute('aria-pressed', wish.has(b.dataset.wish)));
}

export function renderCart() {
  const body = document.querySelector('[data-cart-body]'), foot = document.querySelector('[data-cart-foot]');
  const t = totals(CAT, cart.items(), CONFIG.shipping);
  if (!t.lines.length) {
    body.innerHTML = `<div class="empty"><p class="script">Nothing here yet</p><p style="margin:10px 0 18px">Your next signature scent is waiting.</p><a class="btn btn-primary" href="shop.html">Shop scents</a></div>`;
    foot.innerHTML = ''; return;
  }
  body.innerHTML = t.lines.map(l => `
    <div class="line">
      <a class="th" href="${l.p.url}"><img src="${l.p.img}" alt="" loading="lazy"></a>
      <div><b>${esc(l.p.name)}</b><small>${l.size} ml · ${inr(l.price)}</small>
        <div class="qty" style="margin-top:6px"><button data-q="-1" data-id="${l.id}" data-size="${l.size}" aria-label="Decrease">−</button><span>${l.qty}</span><button data-q="1" data-id="${l.id}" data-size="${l.size}" aria-label="Increase">+</button></div>
      </div>
      <div style="text-align:right"><b style="font-family:var(--sans);font-size:15px">${inr(l.price * l.qty)}</b><br><button class="rm" data-rm data-id="${l.id}" data-size="${l.size}">Remove</button></div>
    </div>`).join('');
  const free = CONFIG.shipping.freeShippingAbove;
  const gap = free != null ? free - t.subtotal : 0;
  foot.innerHTML = `
    ${free != null ? `<div class="ship-meter"><span>${gap > 0 ? `Add <b>${inr(gap)}</b> more for free shipping` : 'You\'ve unlocked <b>free shipping</b> ✦'}</span><i style="width:${Math.min(100, (t.subtotal / free) * 100)}%"></i></div>` : ''}
    <div class="totals"><div><span>Subtotal</span><span>${inr(t.subtotal)}</span></div>
    <div><span>Shipping</span><span>${t.shipping ? inr(t.shipping) : 'Free'}</span></div>
    <div class="grand"><span>Total</span><span>${inr(t.total)}</span></div></div>
    <a class="btn btn-primary btn-block" href="checkout.html">Checkout · ${inr(t.total)}</a>
    <p class="muted center" style="font-size:12px">Pay securely by UPI · no account needed</p>`;
}

function wireGlobal() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-open-cart],[data-close-cart],[data-scrim],[data-menu],[data-add],[data-wish],[data-q],[data-rm]');
    if (!el) return;
    if (el.matches('[data-open-cart]')) return openCart();
    if (el.matches('[data-close-cart],[data-scrim]')) return closeCart();
    if (el.matches('[data-menu]')) {
      const nav = document.querySelector('.mobile-nav'); nav.classList.toggle('open');
      return el.setAttribute('aria-expanded', nav.classList.contains('open'));
    }
    if (el.matches('[data-add]')) {
      e.preventDefault();
      const p = CAT.byId[el.dataset.add];
      let size = Number(el.dataset.size);
      if (!p.prices[String(size)]) size = p.sizes.includes(50) ? 50 : p.sizes[0];
      cart.add(p.id, size, Number(el.dataset.qty || 1));
      toast(`${p.name} added to your bag`);
      if (el.dataset.open !== 'no') openCart();
      return;
    }
    if (el.matches('[data-wish]')) {
      e.preventDefault();
      const on = wish.toggle(el.dataset.wish);
      toast(on ? 'Saved to your wishlist ♥' : 'Removed from wishlist');
      API.syncWishlist?.(wish.ids());
      return;
    }
    if (el.matches('[data-q]')) {
      const i = cart.items().find(x => x.id === el.dataset.id && x.size === Number(el.dataset.size));
      return cart.setQty(el.dataset.id, Number(el.dataset.size), (i?.qty || 0) + Number(el.dataset.q));
    }
    if (el.matches('[data-rm]')) return cart.setQty(el.dataset.id, Number(el.dataset.size), 0);
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCart(); });
  document.querySelector('[data-newsletter]')?.addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target; if (f.website.value) return;
    try { await API.subscribe({ email: f.email.value.trim(), type: 'newsletter' }); f.reset(); toast("You're on the list ✦"); }
    catch { toast('Could not subscribe. Please try again.'); }
  });
}

// ── Product card ──────────────────────────────────────────
export function card(p, { sold = SOLD } = {}) {
  const out = sold.has(p.id);
  const defSize = p.sizes.includes(50) ? 50 : p.sizes[0];
  return `
  <div class="stamp ${p.collection}">
    <a class="pcard" href="${p.url}">
      <button class="wish" data-wish="${p.id}" aria-pressed="${wish.has(p.id)}" aria-label="Save ${esc(p.name)} to wishlist">${ICON.heart}</button>
      <div class="pic"><img src="${p.img}" alt="${esc(p.name)} by Zaza" loading="lazy" width="300" height="360">
        ${p.bestseller && !out ? '<span class="badge">Bestseller</span>' : ''}${out ? '<span class="sold">SOLD OUT</span>' : ''}</div>
      <span class="coll">${p.coll.name}</span>
      <h3>${esc(p.name)}</h3>
      <div class="fam">${esc(p.family)}</div>
      ${bars(p)}
      <div class="foot">
        <span class="price">${p.sizes.length > 1 ? `<small>from</small> ${inr(p.from)}` : `${inr(p.from)} <small>· ${p.sizes[0]} ml</small>`}</span>
        ${out ? '' : `<button class="add-mini" data-add="${p.id}" data-size="${defSize}" aria-label="Add ${esc(p.name)} ${defSize} ml to bag">+</button>`}
      </div>
    </a>
  </div>`;
}

export function bars(p) {
  const w = [100, 78, 58];
  return `<div class="bars">${p.notes.map((n, i) => `<div class="bar"><i style="width:${w[i] * 0.55}%"></i><span>${esc(n)}</span></div>`).join('')}</div>`;
}

export function refreshWishButtons() { updateCounts(); }

export function timeline(status) {
  if (status === 'cancelled') return `<ul class="timeline"><li class="now">Cancelled</li></ul>`;
  const at = FLOW.indexOf(status);
  return `<ul class="timeline">${FLOW.map((s, i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}">${STATUS[s]}</li>`).join('')}</ul>`;
}
