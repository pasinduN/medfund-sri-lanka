// Demo mode: orders live in localStorage. Each order is for one pharmacy.
// TODO: replace with /api/orders — the server also checks stock, prices and who may see each order
import { useMemo, useSyncExternalStore } from "react";
import { todayISO } from "@/lib/dates";

const STORAGE_KEY = "medfund-orders";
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

function saveOrder(order) {
  const orders = parse(readRaw()).filter((o) => o.id !== order.id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...orders, order]));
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

export const allOrders = () => parse(readRaw());

export function useOrders() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => parse(raw).sort((a, b) => b.placedAt.localeCompare(a.placedAt)), [raw]);
}

// "MF-LZ3K9Q" — short enough to read out on the phone
const newOrderId = () => `MF-${Date.now().toString(36).toUpperCase()}`;

// Returns the new order, or null if the browser refused to save it
export function placeOrder(details) {
  const now = new Date().toISOString();
  const order = {
    ...details,
    id: newOrderId(),
    status: "placed",
    placedAt: now,
    placedOn: todayISO(),
    history: [{ status: "placed", at: now }],
  };
  return saveOrder(order) ? order : null;
}

// Every status change is kept, so the customer and the pharmacy see the same timeline
export function setOrderStatus(order, status, extra = {}) {
  return saveOrder({ ...order, ...extra, status, history: [...order.history, { status, at: new Date().toISOString() }] });
}

export const cancelOrder = (order) => order.status === "placed" && setOrderStatus(order, "cancelled");