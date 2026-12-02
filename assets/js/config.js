// ─────────────────────────────────────────────────────────────
//  Zaza site settings. This is the only file you need to edit
//  for payment, contact and backend details.
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  brand: 'Zaza',
  tagline: 'Your Vibe. Bottled.',

  // Payment (UPI). Customers scan the QR or tap "Pay with UPI app".
  upi: { id: 'rudradeepta-1@okhdfcbank', payee: 'Rudra' },
  cod: false, // the brochure says "No COD"

  // Shipping charged per order, in ₹. Set freeShippingAbove to null to always charge.
  shipping: { fee: 60, freeShippingAbove: 999 },

  // Contact
  whatsapp: '918961885952',             // country code + number, no "+"
  email: 'zazafragrancesconnect@gmail.com',
  instagram: 'zaza.fragrances',

  // Admin accounts allowed into admin.html (must match firestore.rules)
  admins: ['zazafragrancesconnect@gmail.com'],

  // Firebase web config. Leave null to run in "preview mode": orders are
  // sent to you on WhatsApp and saved only in the customer's browser.
  // Paste the object from Firebase console → Project settings → Your apps.
  firebase: null,
};
