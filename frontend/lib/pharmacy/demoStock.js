// Demo stock lists until the backend is ready. Prices are made up.
// Kandy Care was last confirmed 9 days ago, to show what an unconfirmed list looks like.
const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

export const DEMO_STOCK = {
  ph1: {
    lastConfirmed: daysAgo(1),
    lastSource: "manual",
    items: {
      m01: { price: 60, inStock: true },
      m02: { price: 45, inStock: true },
      m04: { price: 420, inStock: true },
      m06: { price: 120, inStock: false },
      m09: { price: 560, inStock: true },
      m12: { price: 2850, inStock: true },
      m13: { price: 180, inStock: true },
    },
  },
  ph2: {
    lastConfirmed: daysAgo(9),
    lastSource: "manual",
    items: {
      m01: { price: 58, inStock: true },
      m05: { price: 980, inStock: true },
      m07: { price: 390, inStock: true },
      m11: { price: 1450, inStock: true },
      m12: { price: 2790, inStock: false },
    },
  },
};