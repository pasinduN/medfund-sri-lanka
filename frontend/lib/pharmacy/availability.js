// Joins pharmacies and their stock lists into "where can I get this medicine?" answers.
// TODO: the backend does this as one query (GET /api/medicines/{id}/offers?district=…)
import { canSell } from "./pharmacyStore";
import { daysSince, freshness } from "./stockStore";

// One offer per pharmacy that lists the medicine. Pharmacies that are not verified,
// or whose stock list is too old to trust, are left out entirely.
export function offersFor(medicineId, pharmacies, allStock) {
  return pharmacies
    .filter(canSell)
    .map((pharmacy) => {
      const stock = allStock[pharmacy.id];
      const item = stock?.items[medicineId];
      if (!item) return null;
      const state = freshness(stock);
      if (state === "hidden") return null;
      return { pharmacy, item, state, days: daysSince(stock.lastConfirmed) };
    })
    .filter(Boolean);
}

// For the medicine list: how many trusted pharmacies have it in stock
export const inStockCount = (medicineId, pharmacies, allStock, district) =>
  offersFor(medicineId, pharmacies, allStock).filter(
    (o) => o.item.inStock && (!district || o.pharmacy.district === district || o.pharmacy.delivery?.districts.includes(district)),
  ).length;