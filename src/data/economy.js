// QUAY COINS — shared by client and server. The SERVER is the authority for
// balances, prices and purchases; the client only displays these values.
//
// Coins come from story levels (see campaign.js rewards) and optional packs.
// Every story level is playable without spending anything; coins only unlock
// the exclusive fighters below.
export const COIN_NAME = 'Quay Coins';

// Exclusive fighters sold in the shop (fighter ids from fighters.js)
export const EXCLUSIVES = [
  { id: 'naa', price: 1500 },
  { id: 'kwesi', price: 1500 },
];
export const exclusivePrice = (id) => (EXCLUSIVES.find((e) => e.id === id) || {}).price;
export const isExclusive = (id) => EXCLUSIVES.some((e) => e.id === id);

// Optional real-money coin packs (prices in the smallest currency unit).
// These are TEST-MODE prices until you configure live payments.
export const COIN_PACKS = [
  { id: 'pack_s', name: 'Pocket Change', coins: 500, amount: 99, currency: 'usd' },
  { id: 'pack_m', name: 'Trotro Fare Jar', coins: 1200, amount: 199, currency: 'usd' },
  { id: 'pack_l', name: 'Harbour Chest', coins: 3000, amount: 499, currency: 'usd' },
];
export const packById = (id) => COIN_PACKS.find((p) => p.id === id);
export function formatPrice(amount, currency) {
  const sym = { usd: '$', eur: '€', gbp: '£' }[currency] || currency.toUpperCase() + ' ';
  return sym + (amount / 100).toFixed(2);
}
