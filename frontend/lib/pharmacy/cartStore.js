// The cart lives in this browser, so people can fill it before logging in.
// Each line is one medicine from one pharmacy: { medicineId, pharmacyId, qty, selected }.
// Only ticked (selected) lines go to checkout; the rest wait in the cart.
// TODO: with the backend, save the logged-in user's cart on the server too
import { useMemo, useSyncExternalStore } from "react";
import { MAX_QTY } from "./orderConfig";

const STORAGE_KEY = "medfund-cart";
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

function write(lines) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    return false;
  }
  listeners.forEach((listener) => listener());
  return true;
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

const same = (a, b) => a.medicineId === b.medicineId && a.pharmacyId === b.pharmacyId;

// lines saved before ticking existed count as ticked
export const isSelected = (line) => line.selected !== false;
const clamp = (qty) => Math.max(1, Math.min(MAX_QTY, Math.round(qty)));

export function addToCart(medicineId, pharmacyId, qty = 1) {
  const lines = parse(readRaw());
  const existing = lines.find((l) => same(l, { medicineId, pharmacyId }));
  if (existing) Object.assign(existing, { qty: clamp(existing.qty + qty), selected: true });
  else lines.push({ medicineId, pharmacyId, qty: clamp(qty), selected: true });
  return write(lines);
}

export const setCartQty = (medicineId, pharmacyId, qty) =>
  write(parse(readRaw()).map((l) => (same(l, { medicineId, pharmacyId }) ? { ...l, qty: clamp(qty) } : l)));

export const removeFromCart = (medicineId, pharmacyId) =>
  write(parse(readRaw()).filter((l) => !same(l, { medicineId, pharmacyId })));

export const setLineSelected = (medicineId, pharmacyId, selected) =>
  write(parse(readRaw()).map((l) => (same(l, { medicineId, pharmacyId }) ? { ...l, selected } : l)));

// Tick or untick many lines at once: one pharmacy's, or the whole cart when pharmacyId is null
export const setManySelected = (pharmacyId, selected, medicineIds) =>
  write(
    parse(readRaw()).map((l) =>
      (pharmacyId === null || l.pharmacyId === pharmacyId) && (!medicineIds || medicineIds.includes(l.medicineId)) ? { ...l, selected } : l,
    ),
  );

// After an order is placed, only the medicines that were ordered leave the cart
export const removeOrderedFromCart = (pharmacyId, medicineIds) =>
  write(parse(readRaw()).filter((l) => !(l.pharmacyId === pharmacyId && medicineIds.includes(l.medicineId))));

export function useCart() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => parse(raw), [raw]);
}

export const cartCount = (lines) => lines.reduce((sum, l) => sum + l.qty, 0);