import { useMemo, useSyncExternalStore } from "react";

// Demo mode: blood and organ offers ("I can help") are kept in this browser.
// An offer goes two ways:
//  - "to_patient": a donor (or a visitor with no account) offers to help a patient
//  - "to_donor":   a patient's family asks a donor from the directory to help
// TODO: POST /api/offers and GET /api/offers/mine once the backend is ready.
// The server must check who may see a phone number; this file only hides it on screen.

const KEY = "medfund-offers";
const listeners = new Set();
const EMPTY = "[]";

function readRaw() {
  try {
    return localStorage.getItem(KEY) ?? EMPTY;
  } catch {
    return EMPTY;
  }
}

function subscribe(callback) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // storage blocked — the offer is lost on refresh
  }
  listeners.forEach((fn) => fn());
}

export const readOffers = () => JSON.parse(readRaw());

export function addOffer(offer) {
  const saved = { id: `of${Date.now()}`, date: new Date().toISOString(), status: "new", ...offer };
  write([saved, ...readOffers()]);
  return saved;
}

export function updateOffer(id, change) {
  write(readOffers().map((o) => (o.id === id ? { ...o, ...change } : o)));
}

export function useOffers() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => EMPTY);
  return useMemo(() => JSON.parse(raw), [raw]);
}
