// Cart + wishlist, kept in localStorage (synced to the account when signed in).
const KEY = { cart: 'zaza_cart', wish: 'zaza_wish', last: 'zaza_last_order' };

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const emit = () => window.dispatchEvent(new CustomEvent('zaza:store'));

export const cart = {
  items: () => read(KEY.cart, []),
  count: () => cart.items().reduce((n, i) => n + i.qty, 0),
  add(id, size, qty = 1) {
    const items = cart.items();
    const hit = items.find(i => i.id === id && i.size === size);
    hit ? (hit.qty = Math.min(hit.qty + qty, 20)) : items.push({ id, size, qty });
    write(KEY.cart, items); emit();
  },
  setQty(id, size, qty) {
    let items = cart.items();
    items = qty <= 0 ? items.filter(i => !(i.id === id && i.size === size))
                     : items.map(i => (i.id === id && i.size === size ? { ...i, qty: Math.min(qty, 20) } : i));
    write(KEY.cart, items); emit();
  },
  replace(items) { write(KEY.cart, items); emit(); },
  clear() { write(KEY.cart, []); emit(); },
};

export const wish = {
  ids: () => read(KEY.wish, []),
  has: id => wish.ids().includes(id),
  toggle(id) {
    const ids = wish.ids();
    const next = ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id];
    write(KEY.wish, next); emit();
    return next.includes(id);
  },
  replace(ids) { write(KEY.wish, ids); emit(); },
};

export const lastOrder = {
  get: () => read(KEY.last, null),
  set: o => write(KEY.last, o),
};

// Totals using live catalogue prices (never trust stored prices).
export function totals(cat, items, shipping) {
  const lines = items
    .map(i => ({ ...i, p: cat.byId[i.id], price: cat.byId[i.id]?.prices[String(i.size)] }))
    .filter(l => l.p && l.price);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const free = shipping.freeShippingAbove != null && subtotal >= shipping.freeShippingAbove;
  const ship = lines.length && !free ? shipping.fee : 0;
  return { lines, subtotal, shipping: ship, total: subtotal + ship };
}
