import { boot, card } from '../ui.js';

const { cat } = await boot('shop');
const params = new URLSearchParams(location.search);
const state = { c: params.get('c') || '', v: params.get('v') || '', o: params.get('o') || '', sort: params.get('sort') || '', q: params.get('q') || '' };

const chipRow = (key, entries) => {
  const el = document.querySelector(`[data-f="${key}"]`);
  el.innerHTML = [['', 'All'], ...entries].map(([k, n]) => `<button class="chip" data-k="${k}" aria-pressed="${state[key] === k}">${n}</button>`).join('');
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    state[key] = b.dataset.k; render();
  });
};
chipRow('c', Object.entries(cat.collections).map(([k, c]) => [k, c.name]));
chipRow('v', Object.entries(cat.vibes).map(([k, v]) => [k, v.name]));

const occ = document.querySelector('[data-f="o"]');
occ.innerHTML = `<option value="">Any moment</option>` + Object.entries(cat.occasions).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
occ.value = state.o;
occ.onchange = () => { state.o = occ.value; render(); };
const sort = document.querySelector('[data-sort]');
sort.value = state.sort;
sort.onchange = () => { state.sort = sort.value; render(); };
document.querySelector('[data-clear]').onclick = () => { Object.assign(state, { c: '', v: '', o: '', q: '' }); occ.value = ''; render(); };

function render() {
  let list = cat.products.filter(p =>
    (!state.c || p.collection === state.c) &&
    (!state.v || p.vibes.includes(state.v)) &&
    (!state.o || p.occasions.includes(state.o)) &&
    (!state.q || (p.name + p.family + p.notes.join(' ')).toLowerCase().includes(state.q.toLowerCase())));
  const by = { name: (a, b) => a.name.localeCompare(b.name), price: (a, b) => a.from - b.from || a.order - b.order, 'price-desc': (a, b) => b.from - a.from || a.order - b.order };
  list.sort(by[state.sort] || ((a, b) => a.order - b.order));

  document.querySelector('[data-grid]').innerHTML = list.map(p => card(p)).join('');
  document.querySelector('[data-empty]').hidden = list.length > 0;
  document.querySelector('[data-count]').textContent = `${list.length} fragrance${list.length === 1 ? '' : 's'}`;
  document.querySelector('[data-clear]').hidden = !(state.c || state.v || state.o || state.q);
  document.querySelectorAll('[data-f] .chip').forEach(b => b.setAttribute('aria-pressed', state[b.parentElement.dataset.f] === b.dataset.k));

  const coll = cat.collections[state.c];
  document.querySelector('[data-title]').textContent = coll ? coll.name : state.v ? `${cat.vibes[state.v].name} fragrances` : 'All fragrances';
  if (coll) document.querySelector('[data-sub]').textContent = coll.tagline;
  document.title = `${document.querySelector('[data-title]').textContent} · Zaza`;

  const qs = new URLSearchParams(Object.entries(state).filter(([, v]) => v));
  history.replaceState(null, '', qs.toString() ? `?${qs}` : location.pathname);
}
render();
