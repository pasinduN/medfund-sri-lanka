// Demo mode: pharmacies live in localStorage on top of the demo list.
// TODO: replace these functions with fetch() calls to /api/pharmacies — the pages won't need to change
import { useMemo, useSyncExternalStore } from "react";
import { DEMO_PHARMACIES } from "./demoPharmacies";

const STORAGE_KEY = "medfund-pharmacies";
const listeners = new Set();

// pending → verified, or pending → rejected (can send again); verified ⇄ suspended
export const PHARMACY_STATUSES = ["pending", "verified", "rejected", "suspended"];
export const REJECT_REASONS = ["ph_r_licence", "ph_r_details", "ph_r_other"];

// Only verified pharmacies can list medicines and take orders
export const canSell = (pharmacy) => pharmacy?.status === "verified";

// A pharmacy can fill in its shop profile while it waits for verification
export const canEditProfile = (pharmacy) => ["pending", "verified"].includes(pharmacy?.status);

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

// saved changes are kept by id and override the demo list
function savedById(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function merge(raw) {
  const byId = Object.fromEntries(DEMO_PHARMACIES.map((p) => [p.id, p]));
  return Object.values({ ...byId, ...savedById(raw) });
}

function subscribe(callback) {
  listeners.add(callback);
  const onStorage = (e) => e.key === STORAGE_KEY && callback();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

export const allPharmacies = () => merge(readRaw());

export function savePharmacy(record) {
  const saved = savedById(readRaw());
  saved[record.id] = record;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // storage blocked — the change is lost when the page reloads
  }
  listeners.forEach((listener) => listener());
}

export function usePharmacies() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => merge(raw), [raw]);
}

export function usePharmacyOf(accountId) {
  const pharmacies = usePharmacies();
  return useMemo(() => pharmacies.find((p) => accountId && p.accountId === accountId) ?? null, [pharmacies, accountId]);
}