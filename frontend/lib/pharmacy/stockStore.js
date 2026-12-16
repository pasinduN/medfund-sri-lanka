// Demo mode: each pharmacy's stock list lives in localStorage on top of the demo lists.
// TODO: replace with fetch() calls to /api/pharmacies/{id}/stock — the pages won't need to change
import { useMemo, useSyncExternalStore } from "react";
import { DEMO_STOCK } from "./demoStock";

const STORAGE_KEY = "medfund-stock";
const DAY = 86400000;
const EMPTY = { items: {}, lastConfirmed: null, lastSource: null };
const listeners = new Set();

// How long a stock list is trusted after the pharmacy last confirmed it.
// TODO: move these into the admin settings when the backend is ready
export const STOCK_RULES = { freshDays: 7, hideAfterDays: 14 };

// Where a stock change came from: typed in, an uploaded file, the pharmacy's POS system,
// or just the "my stock is correct" button
export const STOCK_SOURCES = ["manual", "file", "pos", "confirm"];

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function savedById(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const merge = (raw) => ({ ...DEMO_STOCK, ...savedById(raw) });

function subscribe(callback) {
  listeners.add(callback);
  const onStorage = (e) => e.key === STORAGE_KEY && callback();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export const daysSince = (iso, now = Date.now()) => (iso ? Math.floor((now - new Date(iso).getTime()) / DAY) : Infinity);

// fresh → shown normally · stale → shown with "call before you come" · hidden → left out of search
export function freshness(stock) {
  const days = daysSince(stock?.lastConfirmed);
  if (days <= STOCK_RULES.freshDays) return "fresh";
  if (days <= STOCK_RULES.hideAfterDays) return "stale";
  return "hidden";
}

// The one way stock changes, whatever the source. Each change is
// { medicineId, price?, inStock?, image? } or { medicineId, remove: true }; image: null removes the photo.
// Any update also counts as the pharmacy confirming that its list is correct.
// Returns false if the browser refused to save (in the demo, usually because photos filled the storage).
export function updateStock(pharmacyId, changes, source) {
  const saved = savedById(readRaw());
  const current = saved[pharmacyId] ?? DEMO_STOCK[pharmacyId] ?? EMPTY;
  const items = { ...current.items };
  const now = new Date().toISOString();

  for (const { medicineId, remove, price, inStock, image } of changes) {
    if (remove) {
      delete items[medicineId];
      continue;
    }
    const before = items[medicineId] ?? { price: 0, inStock: true };
    items[medicineId] = {
      ...before,
      ...(price !== undefined && { price }),
      ...(inStock !== undefined && { inStock }),
      ...(image !== undefined && { image }),
      updatedOn: now,
    };
  }

  saved[pharmacyId] = { items, lastConfirmed: now, lastSource: source };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
}

// One pharmacy's list right now, for code outside React (like the POS API)
export const pharmacyStock = (pharmacyId) => merge(readRaw())[pharmacyId] ?? EMPTY;

export const confirmStock = (pharmacyId) => updateStock(pharmacyId, [], "confirm");

export function useAllStock() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => merge(raw), [raw]);
}

export function usePharmacyStock(pharmacyId) {
  return useAllStock()[pharmacyId] ?? EMPTY;
}