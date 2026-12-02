// Firestore security-rules tests. Run from this folder:  npm install && npm test
// (needs Java for the Firebase emulator).
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { readFileSync } from 'fs';
import { doc, setDoc, getDoc, updateDoc, writeBatch, collection, addDoc, getDocs, query, where, serverTimestamp } from 'firebase/firestore';
const env = await initializeTestEnvironment({ projectId: 'zaza-test', firestore: { rules: readFileSync('firestore.rules','utf8'), host: '127.0.0.1', port: 8089 } });
const tok = (email, anon) => ({ email, email_verified: true, firebase: { sign_in_provider: anon ? 'anonymous' : 'google.com' } });
const A = env.authenticatedContext('alice', tok('alice@x.com')).firestore();
const G = env.authenticatedContext('guest1', tok(undefined, true)).firestore();
const Bob = env.authenticatedContext('bob', tok('bob@x.com')).firestore();
const Adm = env.authenticatedContext('admin', tok('zazafragrancesconnect@gmail.com')).firestore();
const Pub = env.unauthenticatedContext().firestore();
const order = (id, uid, extra={}) => ({ id, uid, customer:{name:'A',phone:'9876543210',email:'a@x.com'}, address:{line1:'x',line2:'',city:'K',state:'WB',pin:'700016'},
  items:[{id:'delulu',name:'Delulu',size:20,qty:1,price:289}], subtotal:289, shipping:0, total:289, gift:false, giftNote:'', marketing:true,
  status:'awaiting_payment', utr:'', tracking:'', pendingEmail:'placed', createdAt: serverTimestamp(), updatedAt: serverTimestamp(), ...extra });
const place = (db, id, uid, extra) => { const b = writeBatch(db); b.set(doc(db,'orders',id), order(id, uid, extra)); b.set(doc(db,'orderStatus',id), {status:'awaiting_payment',tracking:'',phone4:'3210',total:289,items:['x'],createdAt:serverTimestamp(),updatedAt:serverTimestamp()}); return b.commit(); };
const results = [];
const t = async (name, p) => { try { await p; results.push('PASS '+name); } catch(e) { results.push('FAIL '+name+' :: '+e.message.slice(0,150)); } };
await t('guest (anon) can place order', assertSucceeds(place(G, 'ZZ-AAAAAAAA', 'guest1')));
await t('signed-in user can place order', assertSucceeds(place(A, 'ZZ-BBBBBBBB', 'alice')));
await t('cannot place order for someone else', assertFails(place(A, 'ZZ-CCCCCCCC', 'bob')));
await t('cannot create order already "paid"', assertFails(place(A, 'ZZ-DDDDDDDD', 'alice', {status:'paid'})));
await t('cannot fake total != subtotal+shipping', assertFails(place(A, 'ZZ-EEEEEEEE', 'alice', {total:1})));
await t('unauthenticated cannot place order', assertFails(place(Pub, 'ZZ-FFFFFFFF', 'x')));
await t('owner reads own order', assertSucceeds(getDoc(doc(A,'orders','ZZ-BBBBBBBB'))));
await t('other user cannot read order', assertFails(getDoc(doc(Bob,'orders','ZZ-BBBBBBBB'))));
await t('public cannot read full order', assertFails(getDoc(doc(Pub,'orders','ZZ-BBBBBBBB'))));
await t('public can read orderStatus by id', assertSucceeds(getDoc(doc(Pub,'orderStatus','ZZ-BBBBBBBB'))));
await t('public cannot list orderStatus', assertFails(getDocs(collection(Pub,'orderStatus'))));
await t('owner query own orders', assertSucceeds(getDocs(query(collection(A,'orders'), where('uid','==','alice')))));
await t('user cannot list all orders', assertFails(getDocs(collection(A,'orders'))));
const utr = db => { const b = writeBatch(db); b.update(doc(db,'orders','ZZ-BBBBBBBB'), {utr:'412345678901',status:'payment_submitted',pendingEmail:'utr',updatedAt:serverTimestamp()}); b.update(doc(db,'orderStatus','ZZ-BBBBBBBB'), {status:'payment_submitted',updatedAt:serverTimestamp()}); return b.commit(); };
await t('other user cannot submit UTR', assertFails(utr(Bob)));
await t('owner can submit UTR', assertSucceeds(utr(A)));
await t('owner cannot mark own order paid', assertFails(updateDoc(doc(A,'orders','ZZ-BBBBBBBB'), {status:'paid'})));
await t('owner cannot change price', assertFails(updateDoc(doc(A,'orders','ZZ-BBBBBBBB'), {total:1, status:'payment_submitted', pendingEmail:'utr'})));
await t('admin can list all orders', assertSucceeds(getDocs(collection(Adm,'orders'))));
await t('admin can mark shipped', assertSucceeds((async()=>{ const b=writeBatch(Adm); b.update(doc(Adm,'orders','ZZ-BBBBBBBB'),{status:'shipped',tracking:'x',pendingEmail:'shipped'}); b.update(doc(Adm,'orderStatus','ZZ-BBBBBBBB'),{status:'shipped',tracking:'x'}); await b.commit(); })()));
await t('user cannot write stock', assertFails(setDoc(doc(A,'settings','stock'),{soldOut:[]})));
await t('admin can write stock', assertSucceeds(setDoc(doc(Adm,'settings','stock'),{soldOut:['bomb']})));
await t('public can read stock', assertSucceeds(getDoc(doc(Pub,'settings','stock'))));
await t('user creates own profile', assertSucceeds(setDoc(doc(A,'users','alice'),{email:'alice@x.com',name:'A',phone:'',addresses:[],wishlist:[],prefs:{},createdAt:serverTimestamp()})));
await t('user cannot read other profile', assertFails(getDoc(doc(Bob,'users','alice'))));
await t('anon cannot create profile', assertFails(setDoc(doc(G,'users','guest1'),{email:'g'})));
await t('public can subscribe', assertSucceeds(addDoc(collection(Pub,'subscribers'),{email:'n@x.com',type:'newsletter',createdAt:serverTimestamp()})));
await t('public cannot read subscribers', assertFails(getDocs(collection(Pub,'subscribers'))));
await t('public can send enquiry', assertSucceeds(addDoc(collection(Pub,'enquiries'),{name:'N',phone:'98',email:'',occasion:'Birthday',qty:'5',date:'',message:'hi',pendingEmail:'enquiry',createdAt:serverTimestamp()})));
console.log(results.join('\n'));
await env.cleanup();
