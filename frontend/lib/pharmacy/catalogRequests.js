// Medicines a pharmacy uploaded that are not in the MedFund medicine list yet.
// The admin checks each one and adds it to the list, or dismisses it.
// TODO: replace with /api/catalog-requests when the backend is ready
import { useMemo, useSyncExternalStore } from "react";
import { todayISO } from "@/lib/dates";

const STORAGE_KEY = "medfund-catalog-requests";
const listeners = new Set();

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function parse(raw) {
  try {
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // storage blocked — the requests are lost when the page reloads
  }
  listeners.forEach((listener) => listener());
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

// A barcode is asked about only once per pharmacy, even after the admin dismissed it,
// so a POS that sends its full list every day doesn't fill the admin's list again and again.
// Without a barcode, the same name can be asked again once the old request is closed.
const sameMedicine = (a, b) =>
  a.pharmacyId === b.pharmacyId &&
  (a.barcode && b.barcode
    ? a.barcode.toLowerCase() === b.barcode.toLowerCase()
    : a.status === "open" && `${a.brand}|${a.strength}|${a.barcode}`.toLowerCase() === `${b.brand}|${b.strength}|${b.barcode}`.toLowerCase());

// Skips medicines this pharmacy already asked about. Returns how many were new.
// source: "manual" | "file" | "pos" — where the request came from
export function addCatalogRequests(pharmacy, rows) {
  const list = parse(readRaw());
  const fresh = rows
    .map((row, i) => ({
      id: `cr${Date.now()}-${i}`,
      pharmacyId: pharmacy.id,
      pharmacyName: pharmacy.name,
      accountId: pharmacy.accountId,
      brand: row.brand,
      strength: row.strength,
      barcode: row.barcode ?? "",
      form: row.form ?? "",
      pack: row.pack ?? "",
      source: row.source ?? "manual",
      sentOn: todayISO(),
      status: "open",
    }))
    // also skip repeats inside this one batch
    .filter((request, i, all) => ![...list, ...all.slice(0, i)].some((existing) => sameMedicine(existing, request)));
  write([...list, ...fresh]);
  return fresh.length;
}

export function setCatalogRequestStatus(id, status) {
  write(parse(readRaw()).map((r) => (r.id === id ? { ...r, status } : r)));
}

export function useCatalogRequests() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => parse(raw), [raw]);
}