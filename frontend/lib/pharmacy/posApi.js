// What MedFund's POS API will do, written so it runs in the browser for the demo.
// The Spring Boot endpoint POST /api/v1/pos/stock should follow the same rules and
// give the same answers, so a POS company can build against this today.
import { MEDICINES } from "./medicineCatalog";
import { allPharmacies, canSell } from "./pharmacyStore";
import { pharmacyStock, updateStock } from "./stockStore";
import { findKey, isActive, recordSync } from "./posKeys";
import { POS_API } from "./posConfig";
import { addCatalogRequests } from "./catalogRequests";
import { notifyAdmins } from "@/lib/notificationStore";

const byBarcode = Object.fromEntries(MEDICINES.map((m) => [m.barcode, m]));
const byId = Object.fromEntries(MEDICINES.map((m) => [m.id, m]));

const reply = (status, body) => ({ status, body });

// Checks one item and returns [change, problem]
function readItem(item, index) {
  if (!item || typeof item !== "object") return [null, { index, error: "item must be an object" }];
  const medicine = byBarcode[item.barcode] ?? byId[item.medicineId];
  if (!medicine) return [null, { index, unknown: item.barcode ?? item.medicineId ?? null, name: typeof item.name === "string" ? item.name.trim().slice(0, 80) : "" }];
  if (typeof item.price !== "number" || !(item.price > 0) || item.price > 1000000) {
    return [null, { index, error: "price must be a number above 0" }];
  }
  if (typeof item.inStock !== "boolean") return [null, { index, error: "inStock must be true or false" }];
  return [{ medicineId: medicine.id, price: Math.round(item.price * 100) / 100, inStock: item.inStock }, null];
}

// request: { authorization: "Bearer mfpos_…", body: { full?: boolean, items: [...] } }
export async function handleStockPush({ authorization, body }) {
  const secret = /^Bearer\s+(\S+)$/.exec(authorization ?? "")?.[1];
  const key = await findKey(secret);
  if (!key) return reply(401, { error: "invalid_key", message: "Send a valid key as: Authorization: Bearer mfpos_…" });
  if (!isActive(key)) return reply(401, { error: "key_revoked", message: "This key was turned off by the pharmacy." });

  const pharmacy = allPharmacies().find((p) => p.id === key.pharmacyId);
  if (!canSell(pharmacy)) return reply(403, { error: "pharmacy_not_verified", message: "Only verified pharmacies can send stock." });

  if (!body || !Array.isArray(body.items)) return reply(400, { error: "bad_body", message: "Body must be JSON with an items array." });
  if (body.items.length === 0) return reply(400, { error: "no_items", message: "items is empty." });
  if (body.items.length > POS_API.maxItems) return reply(413, { error: "too_many_items", message: `Send at most ${POS_API.maxItems} items per request.` });

  const changes = [];
  const errors = [];
  const unknown = [];
  const unknownRows = [];
  body.items.forEach((item, index) => {
    const [change, problem] = readItem(item, index);
    if (change) changes.push(change);
    else if (problem.unknown !== undefined) {
      unknown.push(problem.unknown);
      if (item.barcode) unknownRows.push({ brand: problem.name, strength: "", barcode: String(item.barcode), source: "pos" });
    } else errors.push(problem);
  });
  // a request with bad items changes nothing, so the list never ends up half-updated
  if (errors.length) return reply(422, { error: "invalid_items", items: errors });

  // full: true means "this is my whole stock", so anything not sent is out of stock
  let markedOut = 0;
  if (body.full === true) {
    const sent = new Set(changes.map((c) => c.medicineId));
    for (const [medicineId, item] of Object.entries(pharmacyStock(pharmacy.id).items)) {
      if (!sent.has(medicineId) && item.inStock) {
        changes.push({ medicineId, inStock: false });
        markedOut += 1;
      }
    }
  }

  if (!updateStock(pharmacy.id, changes, "pos")) return reply(503, { error: "try_again", message: "Couldn't save. Try again shortly." });

  // Barcodes MedFund doesn't know go to the admin to add to the medicine list,
  // so the pharmacy doesn't have to ask for each one by hand
  const requested = unknownRows.length ? addCatalogRequests(pharmacy, unknownRows) : 0;
  if (requested > 0) notifyAdmins("catalog_request", { name: pharmacy.name, count: requested });

  const result = { received: body.items.length, updated: changes.length - markedOut, markedOut, unknown: [...new Set(unknown)], requested };
  recordSync({ pharmacyId: pharmacy.id, keyId: key.id, keyName: key.name, ...result });
  return reply(200, { ok: true, ...result, confirmedAt: new Date().toISOString() });
}