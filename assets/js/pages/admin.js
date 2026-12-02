import { boot, toast, waLink } from '../ui.js';
import { inr, esc } from '../catalog.js';
import { STATUS, isLive } from '../db.js';
import { CONFIG } from '../config.js';

const { cat, api } = await boot('admin');
const root = document.querySelector('[data-root]');
let orders = [], filter = 'open', tab = 'orders';

api.onAuth(async u => {
  if (!(await api.isAdmin())) {
    root.innerHTML = `<div class="empty"><h1>Admin</h1><p style="margin:12px 0 20px">${u && !u.anon ? `${esc(u.email)} is not an admin account.` : 'Please sign in with the Zaza admin Google account.'}</p><a class="btn btn-primary" href="account.html">Sign in</a></div>`;
    return;
  }
  render();
});

async function render() {
  root.innerHTML = `
    <div class="page-head" style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap">
      <div><span class="eyebrow">Zaza HQ${isLive ? '' : ' · preview (this browser only)'}</span><h1>Admin</h1></div>
      <button class="btn btn-ghost btn-sm" data-csv>Export orders CSV</button>
    </div>
    <div class="tabs">${[['orders', 'Orders'], ['stock', 'Stock'], ['people', 'Subscribers & enquiries']].map(([k, n]) => `<button aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div data-panel></div>`;
  root.querySelectorAll('[data-tab]').forEach(b => (b.onclick = () => { tab = b.dataset.tab; render(); }));
  root.querySelector('[data-csv]').onclick = csv;
  const panel = root.querySelector('[data-panel]');
  if (tab === 'orders') { orders = await api.allOrders(); ordersTab(panel); }
  if (tab === 'stock') stockTab(panel);
  if (tab === 'people') peopleTab(panel);
}

const expected = o => o.items.reduce((s, i) => s + (cat.byId[i.id]?.prices[String(i.size)] || 0) * i.qty, 0) + (o.shipping || 0);

function ordersTab(panel) {
  const open = o => !['delivered', 'cancelled'].includes(o.status);
  const sum = (arr) => arr.reduce((s, o) => s + o.total, 0);
  const paid = orders.filter(o => ['paid', 'packed', 'shipped', 'delivered'].includes(o.status));
  const list = orders.filter(o => filter === 'all' ? true : filter === 'open' ? open(o) : o.status === filter);
  panel.innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${orders.filter(o => o.status === 'payment_submitted').length}</b><small>Payments to verify</small></div>
      <div class="kpi"><b>${orders.filter(o => ['paid', 'packed'].includes(o.status)).length}</b><small>To pack &amp; ship</small></div>
      <div class="kpi"><b>${orders.filter(o => o.status === 'awaiting_payment').length}</b><small>Awaiting payment</small></div>
      <div class="kpi"><b>${inr(sum(paid))}</b><small>Confirmed revenue (${paid.length} orders)</small></div>
    </div>
    <div class="chips scroll" style="margin-bottom:14px">${[['open', 'Open'], ['all', 'All'], ...Object.entries(STATUS)].map(([k, n]) => `<button class="chip" aria-pressed="${filter === k}" data-f="${k}">${n}</button>`).join('')}</div>
    <div class="olist">${list.map(o => {
      const exp = expected(o), mismatch = exp !== o.total;
      const a = o.address;
      return `<div class="ocard" data-o="${o.id}">
        <div class="top"><div><span class="oid">${o.id}</span> <span class="muted" style="font-size:13px">${new Date(o.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></div><span class="status ${o.status}">${STATUS[o.status]}</span></div>
        <div class="two">
          <div><b>${esc(o.customer.name)}</b> · <a href="tel:${esc(o.customer.phone)}">${esc(o.customer.phone)}</a><br><span class="muted" style="font-size:14px">${esc(o.customer.email)}</span>
            <p class="muted" style="font-size:14px;margin-top:6px">${[a.line1, a.line2, a.city, a.state, a.pin].filter(Boolean).map(esc).join(', ')}</p>
            ${o.gift ? `<p style="font-size:14px;margin-top:6px">🎁 <i>${esc(o.giftNote || 'Gift (no note)')}</i></p>` : ''}</div>
          <div><p>${o.items.map(i => `${esc(i.name)} ${i.size}ml × ${i.qty}`).join('<br>')}</p>
            <p style="margin-top:6px"><b>${inr(o.total)}</b> ${mismatch ? `<span class="status cancelled">⚠ expected ${inr(exp)}</span>` : ''}</p>
            <p style="font-size:14px">UTR: ${o.utr ? `<b>${esc(o.utr)}</b>` : '<span class="muted">not submitted</span>'}</p></div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center">
          <select data-st style="padding:9px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card)">${Object.entries(STATUS).map(([k, n]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${n}</option>`).join('')}</select>
          <input data-tr placeholder="Courier tracking link / AWB" value="${esc(o.tracking || '')}" style="flex:1;min-width:180px;padding:9px 12px;border-radius:999px;border:1px solid var(--line);background:var(--card)">
          <button class="btn btn-primary btn-sm" data-save>Update</button>
          <a class="btn btn-wa btn-sm" target="_blank" rel="noopener" href="https://wa.me/91${esc(o.customer.phone)}?text=${encodeURIComponent(`Hi ${o.customer.name.split(' ')[0]}! Update on your Zaza order ${o.id}: ${STATUS[o.status]}.${o.tracking ? ' Track: ' + o.tracking : ''}`)}">WhatsApp</a>
        </div>
      </div>`; }).join('') || '<p class="muted">No orders here.</p>'}</div>`;
  panel.querySelectorAll('[data-f]').forEach(b => (b.onclick = () => { filter = b.dataset.f; ordersTab(panel); }));
  panel.querySelectorAll('[data-save]').forEach(b => (b.onclick = async () => {
    const c = b.closest('[data-o]'), id = c.dataset.o;
    const status = c.querySelector('[data-st]').value, tracking = c.querySelector('[data-tr]').value.trim();
    b.disabled = true;
    try { await api.setStatus(id, status, { tracking }); toast(`${id} → ${STATUS[status]}${isLive && ['paid', 'shipped', 'delivered', 'cancelled'].includes(status) ? ' · customer will be emailed' : ''}`); orders = await api.allOrders(); ordersTab(panel); }
    catch (e) { toast('Update failed: ' + e.message); b.disabled = false; }
  }));
}

async function stockTab(panel) {
  let sold = new Set(await api.getSoldOut());
  panel.innerHTML = `<p class="muted" style="margin-bottom:14px">Untick a scent to mark it <b>sold out</b>. Customers see "Notify me", and ${isLive ? 'everyone who asked is emailed automatically when you tick it back.' : 'in live mode, subscribers are emailed on restock.'}</p>
    <div class="table-wrap"><table><thead><tr><th>In stock</th><th>Scent</th><th>Collection</th></tr></thead><tbody>
    ${cat.products.map(p => `<tr><td><input type="checkbox" data-id="${p.id}" ${sold.has(p.id) ? '' : 'checked'} style="width:20px;height:20px;accent-color:var(--brand)"></td><td>${esc(p.name)}</td><td>${p.coll.name}</td></tr>`).join('')}
    </tbody></table></div>`;
  panel.querySelectorAll('[data-id]').forEach(c => (c.onchange = async () => {
    c.checked ? sold.delete(c.dataset.id) : sold.add(c.dataset.id);
    await api.setSoldOut([...sold]); toast(`${cat.byId[c.dataset.id].name}: ${c.checked ? 'in stock' : 'sold out'}`);
  }));
}

async function peopleTab(panel) {
  const [subs, enq] = await Promise.all([api.listSubscribers(), api.listEnquiries()]);
  panel.innerHTML = `
    <h3 style="margin-bottom:10px">Gifting &amp; bulk enquiries (${enq.length})</h3>
    <div class="table-wrap" style="margin-bottom:28px"><table><thead><tr><th>When</th><th>Name</th><th>Contact</th><th>Occasion / qty</th><th>Message</th></tr></thead><tbody>
    ${enq.map(e => `<tr><td>${new Date(e.at).toLocaleDateString('en-IN')}</td><td>${esc(e.name)}</td><td>${esc(e.phone)}<br>${esc(e.email)}</td><td>${esc(e.occasion)} · ${esc(e.qty)}</td><td>${esc(e.message)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">None yet</td></tr>'}
    </tbody></table></div>
    <h3 style="margin-bottom:10px">Subscribers (${subs.length})</h3>
    <div class="table-wrap"><table><thead><tr><th>Email</th><th>Type</th><th>Scent</th><th>When</th></tr></thead><tbody>
    ${subs.map(s => `<tr><td>${esc(s.email)}</td><td>${esc(s.type)}</td><td>${esc(cat.byId[s.productId]?.name || '')}</td><td>${new Date(s.at).toLocaleDateString('en-IN')}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">None yet</td></tr>'}
    </tbody></table></div>`;
}

async function csv() {
  const all = orders.length ? orders : await api.allOrders();
  const rows = [['Order', 'Date', 'Status', 'Name', 'Phone', 'Email', 'Address', 'Items', 'Total', 'UTR', 'Tracking', 'Gift note']];
  all.forEach(o => rows.push([o.id, o.createdAt, STATUS[o.status], o.customer.name, o.customer.phone, o.customer.email,
    Object.values(o.address).filter(Boolean).join(', '), o.items.map(i => `${i.name} ${i.size}ml x${i.qty}`).join('; '), o.total, o.utr, o.tracking, o.giftNote]));
  const blob = new Blob([rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `zaza-orders-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
}
