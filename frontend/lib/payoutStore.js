import { useMemo, useSyncExternalStore } from "react";

// Demo mode: requests to release campaign money before the campaign ends.
// Money never goes to the patient: it is paid to the hospital, or a MedFund pharmacy gives
// medicines worth the amount and MedFund pays the pharmacy afterwards.
//   pending → approved   (a pharmacy code then has visits in `uses`, see addUse)
//   pending → rejected
// TODO: POST /api/campaigns/{id}/payouts and PATCH /api/admin/payouts/{id} once the backend is ready

const KEY = "medfund-payouts";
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
    // storage blocked — usually the bill photo is too big
    throw new Error("ap_files_too_big");
  }
  listeners.forEach((fn) => fn());
}

export const readPayouts = () => JSON.parse(readRaw());

// a short code the pharmacy checks before giving the medicines, e.g. MF-7K2Q.
// No 0/O, 1/I/L, so it can't be misread when typed from a phone screen.
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newCode = () =>
  `MF-${Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("")}`;

export function addPayout(payout) {
  const saved = { id: `po${Date.now()}`, date: new Date().toISOString(), status: "pending", ...payout };
  if (saved.payTo === "pharmacy") saved.code = newCode();
  write([saved, ...readPayouts()]);
  return saved;
}

export function updatePayout(id, change) {
  write(readPayouts().map((p) => (p.id === id ? { ...p, ...change } : p)));
}

export function usePayouts() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => EMPTY);
  return useMemo(() => JSON.parse(raw), [raw]);
}

// One visit to the pharmacy: the pharmacy types the patient's code, gives the medicines and adds the bill.
// The patient then types the amount on their bill; only when both agree is it sent to MedFund to pay.
export function addUse(payoutId, use) {
  const saved = { id: `use${Date.now()}`, date: new Date().toISOString(), patientAmount: null, status: "waiting_patient", ...use };
  write(readPayouts().map((p) => (p.id === payoutId ? { ...p, uses: [...(p.uses ?? []), saved] } : p)));
  return saved;
}

export function updateUse(payoutId, useId, change) {
  write(
    readPayouts().map((p) =>
      p.id === payoutId ? { ...p, uses: (p.uses ?? []).map((u) => (u.id === useId ? { ...u, ...change } : u)) } : p,
    ),
  );
}

// what's left on a medicine code after earlier visits (a mismatch still counts until the team sorts it out)
export const usedOn = (payout) => (payout.uses ?? []).reduce((total, u) => total + u.amount, 0);
export const leftOn = (payout) => payout.amount - usedOn(payout);

const sum = (list) => list.reduce((total, p) => total + p.amount, 0);
const PAID = ["approved"];

// money already released for a patient, and money waiting for the admin
export const paidOut = (payouts, patientId) => sum(payouts.filter((p) => p.patientId === patientId && PAID.includes(p.status)));
export const waitingOut = (payouts, patientId) => sum(payouts.filter((p) => p.patientId === patientId && p.status === "pending"));