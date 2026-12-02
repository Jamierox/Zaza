// Loads data/products.json once and enriches each product.
let cache;

export function loadCatalog() {
  if (!cache) {
    cache = fetch(new URL('../../data/products.json', import.meta.url))
      .then(r => r.json())
      .then(prepare);
  }
  return cache;
}

function prepare(d) {
  d.byId = {};
  d.products.forEach((p, i) => {
    p.order = i;
    p.coll = d.collections[p.collection];
    p.prices = p.coll.prices;
    p.sizes = Object.keys(p.prices).map(Number).sort((a, b) => a - b);
    p.from = Math.min(...Object.values(p.prices));
    p.img = `assets/img/products/${p.id}.webp`;
    p.url = `product.html?id=${p.id}`;
    d.byId[p.id] = p;
  });
  return d;
}

export const inr = n => '₹' + Number(n).toLocaleString('en-IN');

export function priceOf(cat, id, size) {
  const p = cat.byId[id];
  return p ? p.prices[String(size)] : undefined;
}

// Similar = shares the most vibes/occasions, same collection as a tiebreak.
export function similar(cat, p, n = 4) {
  const score = q =>
    q.vibes.filter(v => p.vibes.includes(v)).length * 3 +
    q.occasions.filter(o => p.occasions.includes(o)).length +
    (q.collection === p.collection ? 1 : 0);
  return cat.products
    .filter(q => q.id !== p.id)
    .map(q => [score(q), q])
    .sort((a, b) => b[0] - a[0])
    .slice(0, n)
    .map(x => x[1]);
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
