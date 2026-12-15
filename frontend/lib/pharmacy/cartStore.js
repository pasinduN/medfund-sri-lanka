// The cart lives in this browser, so people can fill it before logging in.
// Each line is one medicine from one pharmacy: { medicineId, pharmacyId, qty }.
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
const clamp = (qty) => Math.max(1, Math.min(MAX_QTY, Math.round(qty)));

export function addToCart(medicineId, pharmacyId, qty = 1) {
  const lines = parse(readRaw());
  const existing = lines.find((l) => same(l, { medicineId, pharmacyId }));
  if (existing) existing.qty = clamp(existing.qty + qty);
  else lines.push({ medicineId, pharmacyId, qty: clamp(qty) });
  return write(lines);
}

export const setCartQty = (medicineId, pharmacyId, qty) =>
  write(parse(readRaw()).map((l) => (same(l, { medicineId, pharmacyId }) ? { ...l, qty: clamp(qty) } : l)));

export const removeFromCart = (medicineId, pharmacyId) =>
  write(parse(readRaw()).filter((l) => !same(l, { medicineId, pharmacyId })));

// After an order is placed, only that pharmacy's lines leave the cart
export const clearPharmacyFromCart = (pharmacyId) => write(parse(readRaw()).filter((l) => l.pharmacyId !== pharmacyId));

export function useCart() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => parse(raw), [raw]);
}

export const cartCount = (lines) => lines.reduce((sum, l) => sum + l.qty, 0);