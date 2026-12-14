// Joins pharmacies and their stock lists into "where can I get this medicine?" answers.
// TODO: the backend does this as one query (GET /api/offers?q=…&district=…)
import { canSell } from "./pharmacyStore";
import { daysSince, freshness } from "./stockStore";
import { MEDICINES, getMedicine, searchCatalog } from "./medicineCatalog";
import { districtDistance } from "@/lib/districtLocations";

// One offer per pharmacy that lists the medicine. Pharmacies that are not verified,
// or whose stock list is too old to trust, are left out entirely.
export function offersFor(medicineId, pharmacies, allStock) {
  const medicine = getMedicine(medicineId);
  return pharmacies
    .filter(canSell)
    .map((pharmacy) => {
      const stock = allStock[pharmacy.id];
      const item = stock?.items[medicineId];
      if (!medicine || !item) return null;
      const state = freshness(stock);
      if (state === "hidden") return null;
      return { medicine, pharmacy, item, state, days: daysSince(stock.lastConfirmed) };
    })
    .filter(Boolean);
}

// Every in-stock offer for every medicine the search text matches
export const searchOffers = (query, pharmacies, allStock) =>
  searchCatalog(query).flatMap((m) => offersFor(m.id, pharmacies, allStock).filter((o) => o.item.inStock));

// Every in-stock offer, for browsing before the customer types anything
export const allOffers = (pharmacies, allStock) =>
  MEDICINES.flatMap((m) => offersFor(m.id, pharmacies, allStock).filter((o) => o.item.inStock));

// A mixed-up order that stays the same all day and changes the next day,
// so browsing feels fresh without cards jumping around while someone scrolls
const scoreFor = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);
export const mixForToday = (offers, today) =>
  [...offers].sort((a, b) => scoreFor(today + a.medicine.id + a.pharmacy.id) - scoreFor(today + b.medicine.id + b.pharmacy.id));

// Confirmed-this-week stock first, then the cheapest
export const trustedThenCheapest = (a, b) => Number(a.state === "stale") - Number(b.state === "stale") || a.item.price - b.item.price;

// Leaves offers in the order they came in
export const keepOrder = () => 0;

// Groups offers by district: the chosen one first, then the nearest ones, then the rest.
// With no district chosen there is a single group. `sortWithin` orders each group.
export function groupByDistance(offers, district, sortWithin = trustedThenCheapest) {
  if (!district) return [{ district: "", km: 0, offers: [...offers].sort(sortWithin) }];

  const groups = new Map();
  for (const offer of offers) {
    const name = offer.pharmacy.district;
    if (!groups.has(name)) groups.set(name, { district: name, km: districtDistance(district, name), offers: [] });
    groups.get(name).offers.push(offer);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, offers: g.offers.sort(sortWithin) }))
    .sort((a, b) => a.km - b.km || a.district.localeCompare(b.district));
}