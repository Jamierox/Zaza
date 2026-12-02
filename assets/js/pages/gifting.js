import { boot, toast, waLink } from '../ui.js';
import { isLive } from '../db.js';

const { api } = await boot('gifting');
const f = document.querySelector('[data-form]');
f.onsubmit = async e => {
  e.preventDefault();
  if (f.website.value) return;
  const d = Object.fromEntries(new FormData(f)); delete d.website;
  try { await api.enquiry(d); } catch {}
  const text = `Hi Zaza! Gifting enquiry:\nName: ${d.name}\nOccasion: ${d.occasion}\nQuantity: ${d.qty || '-'}\nNeeded by: ${d.date || '-'}\n${d.message || ''}`;
  f.innerHTML = `<p class="script">Thank you, ${d.name.split(' ')[0]}!</p><h3 style="margin:10px 0">We've got your enquiry.</h3>
    <p class="muted" style="margin-bottom:16px">${isLive ? "We'll get back to you within a day." : 'Tap below to send it to us on WhatsApp for the fastest reply.'}</p>
    <a class="btn btn-wa btn-block" target="_blank" rel="noopener" href="${waLink(text)}">${isLive ? 'Chat with us now on WhatsApp' : 'Send on WhatsApp'}</a>`;
  toast('Enquiry received ✦');
};
