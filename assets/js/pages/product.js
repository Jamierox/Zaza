import { boot, card, bars, openCart, toast, waLink, ICON } from '../ui.js';
import { inr, esc, similar } from '../catalog.js';
import { cart, wish } from '../store.js';

const { cat, api, sold } = await boot('shop');
const id = new URLSearchParams(location.search).get('id');
const p = cat.byId[id];
const root = document.querySelector('[data-pdp]');

if (!p) {
  root.innerHTML = `<div class="empty"><h1>Scent not found</h1><p style="margin:12px 0 20px">It may have been renamed.</p><a class="btn btn-primary" href="shop.html">Shop all</a></div>`;
  document.querySelector('[data-similar]').closest('section').remove();
} else render();

function render() {
  const out = sold.has(p.id);
  let size = p.sizes.includes(50) ? 50 : p.sizes[0], qty = 1;
  document.title = `${p.name} · ${p.family} · Zaza`;
  document.querySelector('meta[name=description]').content = `${p.name} by Zaza, ${p.family}. Notes: ${p.notes.join(', ')}. Best for ${p.bestFor}. From ${inr(p.from)}.`;
  const vibes = p.vibes.map(v => `<a class="chip" href="shop.html?v=${v}">${cat.vibes[v].name}</a>`).join('');
  const occ = p.occasions.map(o => `<a class="chip" href="shop.html?o=${o}">${cat.occasions[o]}</a>`).join('');

  root.innerHTML = `
  <div class="pdp ${p.collection}">
    <div><div class="stamp"><div class="pdp-pic">
      <img src="${p.img}" alt="${esc(p.name)} perfume bottle" width="420" height="500">
      <button class="wish" data-wish="${p.id}" aria-pressed="${wish.has(p.id)}" aria-label="Save to wishlist" style="top:14px;right:14px">${ICON.heart}</button>
    </div></div></div>
    <div>
      <div class="crumbs"><a href="shop.html">Shop</a> / <a href="shop.html?c=${p.collection}">${p.coll.name}</a></div>
      <span class="eyebrow" style="color:var(--acc)">${p.coll.name}${p.forHer ? ' · for her' : ''}</span>
      <h1>${esc(p.name)}</h1>
      <div class="fam">${esc(p.family)}</div>
      ${bars(p)}
      <div class="bigprice" data-price></div>
      <div class="muted" style="font-size:14px">Inclusive of all taxes</div>
      ${p.sizes.length > 1 ? `<div class="sizes" role="group" aria-label="Size">${p.sizes.map(s => `
        <button class="size" data-size="${s}" aria-pressed="${s === size}"><b>${s} ml</b><small>${inr(p.prices[s])}${s === 20 ? ' · try it' : s === 100 ? ' · best value' : ''}</small></button>`).join('')}</div>`
      : `<p style="margin:12px 0 18px" class="muted">${p.sizes[0]} ml</p>`}
      ${out ? `<div class="note warn" style="margin-bottom:14px">Sold out right now. We'll restock soon.</div>
        <button class="btn btn-primary btn-block" data-notify>Notify me when it's back</button>`
      : `<div class="buy-row">
          <div class="qty"><button data-qty="-1" aria-label="Decrease">−</button><span data-qv>1</span><button data-qty="1" aria-label="Increase">+</button></div>
          <button class="btn btn-primary" data-buy>Add to bag</button>
        </div>
        <button class="btn btn-ghost btn-block" data-now style="margin-top:10px">Buy now</button>`}
      <a class="btn btn-wa btn-block" style="margin-top:10px" target="_blank" rel="noopener" href="${waLink(`Hi Zaza! I have a question about ${p.name}.`)}">Ask us about ${esc(p.name)} on WhatsApp</a>
      <div class="chips" style="margin-top:20px">${vibes}${occ}</div>
      <div class="info">
        <details open><summary>Notes</summary><ul>${p.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul></details>
        <details><summary>Best for</summary><p>${esc(p.bestFor)}.</p></details>
        <details><summary>How to wear</summary><p>Spray on pulse points (wrists, neck, behind the ears) from about 15 cm away. Don't rub. Layer onto moisturised skin for longer wear.</p></details>
        <details><summary>Delivery &amp; payment</summary><p>Pay instantly by UPI. Orders ship after payment is confirmed. You'll get email updates at every step and can <a href="track.html">track your order</a> anytime. No cash on delivery.</p></details>
      </div>
    </div>
  </div>
  <div class="sticky-buy" data-sticky><div><b>${esc(p.name)}</b><div class="muted" style="font-size:13px" data-sticky-price></div></div>
    ${out ? '<button class="btn btn-primary" data-notify>Notify me</button>' : '<button class="btn btn-primary" data-buy>Add to bag</button>'}</div>`;

  const setPrice = () => {
    root.querySelector('[data-price]').textContent = inr(p.prices[size]);
    root.querySelector('[data-sticky-price]').textContent = `${size} ml · ${inr(p.prices[size])}`;
  };
  setPrice();
  root.addEventListener('click', e => {
    const s = e.target.closest('[data-size]');
    if (s && s.classList.contains('size')) {
      size = Number(s.dataset.size);
      root.querySelectorAll('.size').forEach(b => b.setAttribute('aria-pressed', b === s)); setPrice();
    }
    const q = e.target.closest('[data-qty]');
    if (q) { qty = Math.max(1, Math.min(20, qty + Number(q.dataset.qty))); root.querySelector('[data-qv]').textContent = qty; }
    if (e.target.closest('[data-buy]')) { cart.add(p.id, size, qty); toast(`${p.name} ${size} ml added`); openCart(); }
    if (e.target.closest('[data-now]')) { cart.add(p.id, size, qty); location.href = 'checkout.html'; }
    if (e.target.closest('[data-notify]')) openNotify();
  });

  // sticky mobile buy bar after scrolling past the main button
  const main = root.querySelector('[data-buy],[data-notify]');
  new IntersectionObserver(([en]) => root.querySelector('[data-sticky]').classList.toggle('show', !en.isIntersecting && en.boundingClientRect.top < 0)).observe(main);

  document.querySelector('[data-similar]').innerHTML = similar(cat, p).map(q => card(q)).join('');
}

function openNotify() {
  const m = document.querySelector('[data-notify-modal]');
  m.querySelector('[data-notify-name]').textContent = p.name;
  m.classList.add('open');
  m.querySelectorAll('[data-close-modal]').forEach(b => (b.onclick = () => m.classList.remove('open')));
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const f = e.target; if (f.website.value) return;
    try { await api.subscribe({ email: f.email.value.trim(), type: 'restock', productId: p.id }); m.classList.remove('open'); toast("Done. We'll email you when it's back ✦"); }
    catch { toast('Something went wrong. Please try again.'); }
  };
}
