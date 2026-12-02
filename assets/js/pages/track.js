import { boot, waLink, timeline } from '../ui.js';
import { inr, esc } from '../catalog.js';
import { STATUS } from '../db.js';
import { lastOrder } from '../store.js';

const { api } = await boot('track');
const f = document.querySelector('[data-form]'), out = document.querySelector('[data-result]');
const qid = new URLSearchParams(location.search).get('id');
const last = lastOrder.get();
if (qid) f.id.value = qid;
if (last && (!qid || qid === last.id)) { f.id.value = last.id; f.phone.value = last.customer.phone; go(); }

f.onsubmit = e => { e.preventDefault(); go(); };

async function go() {
  out.innerHTML = '<p class="muted">Looking it up…</p>';
  const o = await api.trackOrder(f.id.value, f.phone.value).catch(() => null);
  if (!o) {
    out.innerHTML = `<div class="note warn">We couldn't find that order. Check the ID and phone number, or <a target="_blank" rel="noopener" href="${waLink(`Hi Zaza! Can you check my order ${f.id.value}?`)}">ask us on WhatsApp</a>.</div>`;
    return;
  }
  out.innerHTML = `<div class="card-box">
    <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><span class="oid">${esc(o.id)}</span><span class="status ${o.status}">${STATUS[o.status] || o.status}</span></div>
    ${timeline(o.status)}
    ${o.tracking ? `<p><b>Courier tracking:</b> ${/^https?:/.test(o.tracking) ? `<a href="${esc(o.tracking)}" target="_blank" rel="noopener">Track parcel →</a>` : esc(o.tracking)}</p>` : ''}
    ${o.items ? `<p class="muted" style="font-size:14px;margin-top:10px">${o.items.map(esc).join(' · ')} · ${inr(o.total)}</p>` : ''}
    ${o.status === 'awaiting_payment' && last?.id === o.id ? `<a class="btn btn-primary btn-block" style="margin-top:14px" href="checkout.html?order=${o.id}">Complete payment</a>` : ''}
  </div>`;
}
