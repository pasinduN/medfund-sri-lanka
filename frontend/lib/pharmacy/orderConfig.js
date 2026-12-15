// Order settings in one place, so adding a payment or delivery option is a one-line change.

// Turn card on once a payment gateway (e.g. PayHere) is connected; card details never touch our server
export const PAYMENT_METHODS = [
  { id: "cod", enabled: true },
  { id: "card", enabled: false },
];

export const FULFILMENT_METHODS = ["pickup", "delivery"];

// MedFund is free for now. A fee here shows on every order total and receipt automatically.
export const PLATFORM_FEE = 0;

export const MAX_QTY = 10;

// placed → accepted → ready (pickup) or on_the_way (delivery) → completed
// placed → rejected (by the pharmacy) or cancelled (by the customer)
export const ORDER_STATUSES = ["placed", "accepted", "ready", "on_the_way", "completed", "rejected", "cancelled"];
export const OPEN_STATUSES = ["placed", "accepted", "ready", "on_the_way"];

// Each fee is a line on the order, so a new kind of fee needs no other code changes
export function orderFees(fulfilment, pharmacy) {
  const fees = [];
  if (fulfilment === "delivery") fees.push({ type: "delivery", amount: pharmacy.delivery?.fee ?? 0 });
  if (PLATFORM_FEE > 0) fees.push({ type: "platform", amount: PLATFORM_FEE });
  return fees;
}

export const itemsTotal = (items) => items.reduce((sum, i) => sum + i.price * i.qty, 0);
export const orderTotal = (order) => itemsTotal(order.items) + order.fees.reduce((sum, f) => sum + f.amount, 0);