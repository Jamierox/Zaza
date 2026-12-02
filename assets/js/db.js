// Backend switch. With CONFIG.firebase set → real accounts/orders (Firebase).
// Without it → "preview mode": everything stays in this browser and orders
// are confirmed with Zaza over WhatsApp.
import { CONFIG } from './config.js';

export const isLive = !!CONFIG.firebase;
let impl;

export function db() {
  if (!impl) {
    impl = (isLive ? import('./db-firebase.js') : import('./db-local.js')).then(m => m.create(CONFIG));
  }
  return impl;
}

// Short, unambiguous order IDs, e.g. ZZ-7KQ4M2PX
export function newOrderId() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint8Array(8));
  return 'ZZ-' + Array.from(r, b => A[b % A.length]).join('');
}

export const STATUS = {
  awaiting_payment: 'Awaiting payment',
  payment_submitted: 'Payment being verified',
  paid: 'Payment confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
export const FLOW = ['awaiting_payment', 'payment_submitted', 'paid', 'packed', 'shipped', 'delivered'];

export const last4 = phone => String(phone || '').replace(/\D/g, '').slice(-4);
