// Preview backend: stores everything in this browser's localStorage.
// Same interface as db-firebase.js so pages don't care which one runs.
import { last4 } from './db.js';

const K = 'zaza_local_db';
const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const save = d => { try { localStorage.setItem(K, JSON.stringify(d)); } catch {} };
const now = () => new Date().toISOString();

export function create(CONFIG) {
  let listeners = [];
  const d0 = load();
  d0.orders ||= {}; d0.users ||= {}; d0.subs ||= []; d0.enquiries ||= []; d0.soldOut ||= [];
  save(d0);

  const user = () => { const d = load(); return d.session ? { ...d.users[d.session], uid: d.session } : null; };
  const fire = () => listeners.forEach(f => f(user()));

  const api = {
    mode: 'preview',
    onAuth(cb) { listeners.push(cb); cb(user()); },
    currentUser: user,

    async signInGoogle() { throw new Error('Google sign-in needs Firebase (see docs/SETUP.md). In preview, use email.'); },
    async sendEmailLink(email) {
      // Preview: sign straight in with the email (no real email is sent).
      const d = load(); const uid = 'local-' + email.toLowerCase();
      d.users[uid] ||= { email, name: '', phone: '', addresses: [], prefs: { orders: true, reminders: true, launches: true }, createdAt: now() };
      d.session = uid; save(d); fire();
      return { previewSignedIn: true };
    },
    async completeEmailLink() { return false; },
    async signOut() { const d = load(); delete d.session; save(d); fire(); },

    async getProfile() { return user(); },
    async saveProfile(patch) {
      const d = load(); if (!d.session) throw new Error('Not signed in');
      Object.assign(d.users[d.session], patch); save(d); fire(); return user();
    },
    async syncWishlist(ids) { const d = load(); if (d.session) { d.users[d.session].wishlist = ids; save(d); } },
    async deleteAccount() { const d = load(); if (d.session) { delete d.users[d.session]; delete d.session; save(d); fire(); } },

    async createOrder(o) {
      const d = load(); const u = user();
      const order = { ...o, uid: u?.uid || null, status: 'awaiting_payment', utr: '', tracking: '', createdAt: now(), updatedAt: now() };
      d.orders[o.id] = order; save(d); return order;
    },
    async submitUtr(id, utr) {
      const d = load(); const o = d.orders[id]; if (!o) throw new Error('Order not found');
      Object.assign(o, { utr, status: 'payment_submitted', updatedAt: now() }); save(d); return o;
    },
    async myOrders() {
      const u = user(); if (!u) return [];
      return Object.values(load().orders).filter(o => o.uid === u.uid || (o.customer?.email || '').toLowerCase() === (u.email || '').toLowerCase())
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async trackOrder(id, phone) {
      const o = load().orders[id.trim().toUpperCase()];
      if (!o || last4(o.customer.phone) !== last4(phone)) return null;
      return { id: o.id, status: o.status, tracking: o.tracking, total: o.total, items: o.items.map(i => `${i.name} ${i.size}ml ×${i.qty}`), updatedAt: o.updatedAt, createdAt: o.createdAt };
    },

    async getSoldOut() { return load().soldOut; },
    async subscribe(s) { const d = load(); d.subs.push({ ...s, at: now() }); save(d); },
    async enquiry(e) { const d = load(); d.enquiries.push({ ...e, at: now() }); save(d); },

    // admin (preview: anyone on this device)
    async isAdmin() { return true; },
    async allOrders() { return Object.values(load().orders).sort((a, b) => b.createdAt.localeCompare(a.createdAt)); },
    async setStatus(id, status, extra = {}) { const d = load(); Object.assign(d.orders[id], { status, ...extra, updatedAt: now() }); save(d); },
    async setSoldOut(ids) { const d = load(); d.soldOut = ids; save(d); },
    async listSubscribers() { return load().subs; },
    async listEnquiries() { return load().enquiries; },
  };
  return api;
}
