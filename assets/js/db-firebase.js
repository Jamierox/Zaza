// Live backend: Firebase Auth + Firestore (free Spark plan).
// Data model (see firebase/firestore.rules):
//   users/{uid}          profile, addresses, wishlist, prefs
//   orders/{id}          full order (owner + admin only)
//   orderStatus/{id}     public, non-personal status used by the Track page
//   settings/stock       { soldOut: [productId] }
//   subscribers/{auto}   newsletter / back-in-stock sign-ups (create only)
//   enquiries/{auto}     gifting / bulk enquiries (create only)
import { last4 } from './db.js';

const V = '10.12.2';
const [{ initializeApp }, A, F] = await Promise.all([
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
  import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
]);

const iso = t => (t?.toDate ? t.toDate().toISOString() : t || new Date().toISOString());
const EMAIL_KEY = 'zaza_signin_email';
// Status changes that trigger a customer email (sent by Apps Script)
const EMAIL_ON = ['paid', 'shipped', 'delivered', 'cancelled'];

export function create(CONFIG) {
  const app = initializeApp(CONFIG.firebase);
  const auth = A.getAuth(app);
  const fs = F.getFirestore(app);
  const ref = (...p) => F.doc(fs, ...p);
  let profile = null;

  const shape = (u, p) => u && ({ ...(p || {}), uid: u.uid, email: u.email || p?.email || '', name: p?.name || u.displayName || '', anon: u.isAnonymous, verified: u.emailVerified });

  async function loadProfile(u) {
    if (!u || u.isAnonymous) return (profile = null);
    const s = await F.getDoc(ref('users', u.uid));
    if (s.exists()) profile = s.data();
    else {
      profile = { email: u.email, name: u.displayName || '', phone: '', addresses: [], wishlist: [], prefs: { orders: true, reminders: true, launches: true }, createdAt: F.serverTimestamp() };
      await F.setDoc(ref('users', u.uid), profile);
    }
    // merge wishlist saved on this device into the account
    try {
      const local = JSON.parse(localStorage.getItem('zaza_wish') || '[]');
      const merged = [...new Set([...(profile.wishlist || []), ...local])];
      if (merged.length !== (profile.wishlist || []).length) await F.updateDoc(ref('users', u.uid), { wishlist: merged });
      profile.wishlist = merged;
      localStorage.setItem('zaza_wish', JSON.stringify(merged));
      window.dispatchEvent(new CustomEvent('zaza:store'));
    } catch {}
    return profile;
  }

  async function ensureUser() {
    if (auth.currentUser) return auth.currentUser;
    return (await A.signInAnonymously(auth)).user; // guest checkout
  }

  return {
    mode: 'live',
    onAuth(cb) { A.onAuthStateChanged(auth, async u => { await loadProfile(u); cb(shape(u, profile)); }); },
    currentUser: () => shape(auth.currentUser, profile),

    async signInGoogle() {
      const provider = new A.GoogleAuthProvider();
      const cur = auth.currentUser;
      if (cur?.isAnonymous) {
        try { return await A.linkWithPopup(cur, provider); } // keeps guest orders on the new account
        catch (e) {
          const cred = A.GoogleAuthProvider.credentialFromError(e);
          if (cred) return A.signInWithCredential(auth, cred);
          throw e;
        }
      }
      return A.signInWithPopup(auth, provider);
    },
    async sendEmailLink(email) {
      await A.sendSignInLinkToEmail(auth, email, { url: new URL('account.html', location.href).href, handleCodeInApp: true });
      localStorage.setItem(EMAIL_KEY, email);
      return { sent: true };
    },
    async completeEmailLink() {
      if (!A.isSignInWithEmailLink(auth, location.href)) return false;
      let email = localStorage.getItem(EMAIL_KEY) || prompt('Please confirm your email to finish signing in');
      if (!email) return false;
      const cur = auth.currentUser;
      try {
        if (cur?.isAnonymous) await A.linkWithCredential(cur, A.EmailAuthProvider.credentialWithLink(email, location.href));
        else await A.signInWithEmailLink(auth, email, location.href);
      } catch { await A.signInWithEmailLink(auth, email, location.href); }
      localStorage.removeItem(EMAIL_KEY);
      history.replaceState(null, '', location.pathname);
      return true;
    },
    signOut: () => A.signOut(auth),

    async getProfile() { return shape(auth.currentUser, await loadProfile(auth.currentUser)); },
    async saveProfile(patch) {
      const u = auth.currentUser; if (!u || u.isAnonymous) throw new Error('Not signed in');
      await F.updateDoc(ref('users', u.uid), patch);
      Object.assign(profile, patch); return shape(u, profile);
    },
    async syncWishlist(ids) {
      const u = auth.currentUser; if (u && !u.isAnonymous) await F.updateDoc(ref('users', u.uid), { wishlist: ids });
    },
    async deleteAccount() {
      const u = auth.currentUser; if (!u) return;
      await F.deleteDoc(ref('users', u.uid));
      await A.deleteUser(u); // may ask to sign in again if the session is old
    },

    async createOrder(o) {
      const u = await ensureUser();
      const b = F.writeBatch(fs);
      const order = { ...o, uid: u.uid, status: 'awaiting_payment', utr: '', tracking: '', pendingEmail: 'placed', createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp() };
      b.set(ref('orders', o.id), order);
      b.set(ref('orderStatus', o.id), {
        status: 'awaiting_payment', tracking: '', phone4: last4(o.customer.phone), total: o.total,
        items: o.items.map(i => `${i.name} ${i.size}ml ×${i.qty}`), createdAt: F.serverTimestamp(), updatedAt: F.serverTimestamp(),
      });
      await b.commit();
      return { ...order, createdAt: new Date().toISOString() };
    },
    async submitUtr(id, utr) {
      const b = F.writeBatch(fs);
      b.update(ref('orders', id), { utr, status: 'payment_submitted', pendingEmail: 'utr', updatedAt: F.serverTimestamp() });
      b.update(ref('orderStatus', id), { status: 'payment_submitted', updatedAt: F.serverTimestamp() });
      await b.commit();
    },
    async myOrders() {
      const u = auth.currentUser; if (!u) return [];
      const s = await F.getDocs(F.query(F.collection(fs, 'orders'), F.where('uid', '==', u.uid)));
      return s.docs.map(d => ({ ...d.data(), createdAt: iso(d.data().createdAt), updatedAt: iso(d.data().updatedAt) }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async trackOrder(id, phone) {
      id = id.trim().toUpperCase();
      const s = await F.getDoc(ref('orderStatus', id)).catch(() => null);
      if (!s?.exists() || s.data().phone4 !== last4(phone)) return null;
      const x = s.data();
      return { id, ...x, createdAt: iso(x.createdAt), updatedAt: iso(x.updatedAt) };
    },

    async getSoldOut() { const s = await F.getDoc(ref('settings', 'stock')); return s.exists() ? s.data().soldOut || [] : []; },
    async subscribe(x) { await F.addDoc(F.collection(fs, 'subscribers'), { ...x, email: x.email.toLowerCase(), createdAt: F.serverTimestamp() }); },
    async enquiry(x) { await F.addDoc(F.collection(fs, 'enquiries'), { ...x, pendingEmail: 'enquiry', createdAt: F.serverTimestamp() }); },

    // ── admin ──
    async isAdmin() { const u = auth.currentUser; return !!(u && u.emailVerified && CONFIG.admins.includes(u.email)); },
    async allOrders() {
      const s = await F.getDocs(F.query(F.collection(fs, 'orders'), F.orderBy('createdAt', 'desc'), F.limit(500)));
      return s.docs.map(d => ({ ...d.data(), createdAt: iso(d.data().createdAt), updatedAt: iso(d.data().updatedAt) }));
    },
    async setStatus(id, status, extra = {}) {
      const b = F.writeBatch(fs);
      const patch = { status, ...extra, updatedAt: F.serverTimestamp() };
      b.update(ref('orders', id), EMAIL_ON.includes(status) ? { ...patch, pendingEmail: status, ...(status === 'delivered' ? { deliveredAt: F.serverTimestamp() } : {}) } : patch);
      b.update(ref('orderStatus', id), { status, tracking: extra.tracking ?? '', updatedAt: F.serverTimestamp() });
      await b.commit();
    },
    async setSoldOut(ids) { await F.setDoc(ref('settings', 'stock'), { soldOut: ids, updatedAt: F.serverTimestamp() }); },
    async listSubscribers() { const s = await F.getDocs(F.collection(fs, 'subscribers')); return s.docs.map(d => ({ ...d.data(), at: iso(d.data().createdAt) })); },
    async listEnquiries() { const s = await F.getDocs(F.collection(fs, 'enquiries')); return s.docs.map(d => ({ ...d.data(), at: iso(d.data().createdAt) })); },
  };
}
