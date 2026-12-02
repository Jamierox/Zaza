import { boot, card, waLink } from '../ui.js';

const { cat } = await boot('quiz');
const root = document.querySelector('[data-quiz]');
const ans = {};

const Q = [
  { key: 'who', title: 'Who is it for?', sub: "Shopping for yourself or someone special, we've got you.",
    opts: [['her', '💃', 'For her', 'Her Era & more'], ['him', '🕺', 'For him', 'His Era & more'], ['any', '✨', 'Anyone / unisex', 'Rules are boring']] },
  { key: 'mood', title: 'Pick the vibe', sub: 'How do you want people to remember you?',
    opts: [['fresh-effortless', '☁️', 'Fresh & Effortless', 'Clean, light, easy'], ['sweet-addictive', '🍰', 'Sweet & Addictive', 'Gourmand, cosy, moreish'],
           ['clean-sophisticated', '🕶️', 'Clean & Sophisticated', 'Polished, quietly expensive'], ['bold-mysterious', '🌑', 'Bold & Mysterious', 'Dark, deep, unforgettable'],
           ['romantic-floral', '🌸', 'Romantic & Floral', 'Soft, pretty, dreamy'], ['warm-sensual', '🔥', 'Warm & Sensual', 'Spice, amber, skin']] },
  { key: 'when', title: "Where are you wearing it?", sub: 'Your main moment. You can always layer later.',
    opts: [['daily', '☀️', 'Every day', 'College, errands, hangouts'], ['office', '💼', 'Office', 'All-day, not too loud'],
           ['date', '🥂', 'Date night', 'Close-up and personal'], ['party', '🪩', 'Party & clubbing', 'Projection, please'],
           ['formal', '💍', 'Weddings & formal', 'Dressed up'], ['active', '🏝️', 'Gym, brunch & holidays', 'Fresh and breezy']] },
];

function step(i) {
  const q = Q[i];
  root.innerHTML = `
    <div class="q-progress"><i style="width:${(i / Q.length) * 100 + 8}%"></i></div>
    <span class="eyebrow">Question ${i + 1} of ${Q.length}</span>
    <h1 style="font-size:clamp(32px,5vw,48px);margin-top:6px">${q.title}</h1>
    <p class="muted" style="margin-top:6px">${q.sub}</p>
    <div class="q-opts">${q.opts.map(([k, e, t, s]) => `<button class="q-opt" data-k="${k}"><span class="emo" aria-hidden="true">${e}</span><span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>
    ${i ? '<button class="btn btn-ghost btn-sm" style="margin-top:22px" data-back>← Back</button>' : ''}`;
  root.querySelectorAll('.q-opt').forEach(b => (b.onclick = () => { ans[q.key] = b.dataset.k; i + 1 < Q.length ? step(i + 1) : results(); }));
  root.querySelector('[data-back]')?.addEventListener('click', () => step(i - 1));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function results() {
  // Brochure mood maps give the core picks; occasion fit ranks them and adds extras.
  const maps = ans.who === 'any' ? [cat.moodMap.her, cat.moodMap.him] : [cat.moodMap[ans.who]];
  const core = [...new Set(maps.flatMap(m => m[ans.mood] || []))];
  const score = p =>
    (core.includes(p.id) ? 10 : 0) + (p.occasions.includes(ans.when) ? 4 : 0) +
    (ans.who === 'her' && p.collection === 'her-era' ? 1 : 0) + (ans.who === 'him' && p.collection === 'his-era' ? 1 : 0) +
    (ans.who === 'any' && p.collection === 'more-moods' ? 1 : 0) - (ans.who === 'him' && (p.collection === 'her-era' || p.forHer) ? 6 : 0) -
    (ans.who === 'her' && p.collection === 'his-era' ? 6 : 0);
  const ranked = cat.products.map(p => [score(p), p]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const top = ranked.slice(0, 3), more = ranked.slice(3, 7);
  const moodName = cat.moods[ans.mood], occName = cat.occasions[ans.when];

  root.innerHTML = `
    <div class="q-progress"><i style="width:100%"></i></div>
    <div class="center"><div class="script">Your vibe is…</div>
      <h1 style="font-size:clamp(34px,6vw,56px);margin:8px 0">${moodName}</h1>
      <p class="muted">Matched for ${occName.toLowerCase()}. Start with a 20 ml to test it on your skin.</p></div>
    <div class="grid" style="margin-top:28px">${top.map(p => card(p)).join('')}</div>
    ${more.length ? `<h3 style="margin:36px 0 14px">Also worth a sniff</h3><div class="grid g4">${more.map(p => card(p)).join('')}</div>` : ''}
    <div class="center" style="margin-top:32px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
      <button class="btn btn-ghost" data-restart>Retake quiz</button>
      <a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink(`Hi Zaza! My quiz result was "${moodName}" for ${occName}. Can you help me choose between ${top.map(p => p.name).join(', ')}?`)}">Still unsure? Ask us</a>
    </div>`;
  root.querySelector('[data-restart]').onclick = () => step(0);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

step(0);
