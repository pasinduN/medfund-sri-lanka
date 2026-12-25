import { useCallback, useMemo, useSyncExternalStore } from "react";
import { addDays, daysBetween, parseDate, toISO, todayISO } from "./dates";
import { DONOR_SETTINGS, REWARD_TIERS } from "./settings";
import { allAccounts } from "./demoAuth";

// Demo mode: each user's donor card is saved in localStorage.
// TODO: GET / PUT /api/donors/me once the backend is ready

const storageKey = (userId) => `medfund-donor-${userId}`;
const listeners = new Set();

// Kamal (demo donor) starts with some history so the profile has something to show
const SEEDS = {
  u1: {
    status: "active",
    verified: true,
    bloodGroup: "O−",
    district: "Colombo",
    urgent: true,
    pledges: [{ organ: "Eyes (cornea)", date: "2025-08-14" }],
    donations: [
      { id: "d1", type: "blood", date: "2026-09-20", place: "National Blood Centre, Narahenpita" },
      { id: "d2", type: "blood", date: "2026-05-11", place: "Colombo South Teaching Hospital" },
      { id: "d3", type: "blood", date: "2026-01-06", place: "Donation camp, Maharagama" },
      { id: "d4", type: "blood", date: "2025-08-30", place: "National Blood Centre, Narahenpita" },
    ],
  },
};

export const emptyDonor = () => ({
  status: "active",
  verified: false,
  bloodGroup: "",
  district: "",
  urgent: false,
  // the donor chooses whether patients who ask for help can see their number
  showPhone: false,
  pledges: [],
  donations: [],
});

function readRaw(userId) {
  if (!userId) return null;
  try {
    const saved = localStorage.getItem(storageKey(userId));
    if (saved) return saved;
  } catch {
    // fall through to the seed
  }
  return SEEDS[userId] ? JSON.stringify(SEEDS[userId]) : null;
}

function subscribe(callback) {
  listeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

export function saveDonor(userId, record) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(record));
  } catch {
    // storage blocked — the change is lost on refresh
  }
  listeners.forEach((fn) => fn());
}

export function readDonorRecord(userId) {
  const raw = readRaw(userId);
  return raw ? JSON.parse(raw) : null;
}

export function useDonorRecord(userId) {
  const raw = useSyncExternalStore(subscribe, () => readRaw(userId), () => null);
  const record = useMemo(() => (raw ? JSON.parse(raw) : null), [raw]);
  const save = useCallback((next) => userId && saveDonor(userId, next), [userId]);
  return [record, save];
}

// ---------- rules used by the profile page ----------

export function lastBloodDonation(record) {
  return (record?.donations ?? [])
    .filter((d) => d.type === "blood")
    .map((d) => d.date)
    .sort()
    .at(-1) ?? null;
}

export function bloodEligibility(record, today = todayISO()) {
  const last = lastBloodDonation(record);
  if (!last) return { canDonate: true, last: null };
  const nextDate = addDays(last, DONOR_SETTINGS.bloodWaitDays);
  const daysLeft = daysBetween(today, nextDate);
  return { canDonate: daysLeft <= 0, last, nextDate, daysLeft: Math.max(0, daysLeft) };
}

// Returns the blood donation that is too close to `date`, or null if the date is fine
export function clashingDonation(record, date) {
  return (record?.donations ?? []).find(
    (d) => d.type === "blood" && Math.abs(daysBetween(d.date, date)) < DONOR_SETTINGS.bloodWaitDays
  ) ?? null;
}

// Periods line up with the calendar: 12 months = Jan–Dec, 6 months = Jan–Jun / Jul–Dec
export function rewardPeriod(today = todayISO()) {
  const months = DONOR_SETTINGS.rewardPeriodMonths;
  const now = parseDate(today);
  const start = new Date(now.getFullYear(), Math.floor(now.getMonth() / months) * months, 1);
  const end = new Date(start.getFullYear(), start.getMonth() + months, 1);
  return { start: toISO(start), renews: toISO(end) };
}

export function rewardStatus(record, today = todayISO()) {
  const { start, renews } = rewardPeriod(today);
  const count = (record?.donations ?? []).filter((d) => d.date >= start && d.date < renews).length;
  const tier = [...REWARD_TIERS].reverse().find((t) => count >= t.min) ?? null;
  const next = REWARD_TIERS.find((t) => count < t.min) ?? null;
  return { start, renews, count, tier, next };
}
// ---------- the public donor directory ----------

// Registered donors made on this browser, as directory rows (one for blood, one per organ pledge).
// Only active, verified donors are listed; "hide my ad" and "remove my ad" take them off.
// TODO: GET /api/donors?group=&district= once the backend is ready
function listedRaw() {
  const rows = [];
  for (const account of allAccounts()) {
    if (account.role !== "donor" && account.role !== "patient") continue;
    const record = readDonorRecord(account.id);
    if (!record) continue;
    const base = {
      userId: account.id,
      sampleId: account.donorId ?? null,
      name: account.name,
      district: record.district,
      group: record.bloodGroup,
      urgent: record.urgent,
      listed: record.status === "active" && record.verified !== false,
      phone: record.showPhone ? account.phone : null,
    };
    if (record.bloodGroup) rows.push({ ...base, id: `u-${account.id}`, type: "Blood", available: true });
    for (const p of record.pledges ?? []) {
      rows.push({ ...base, id: `u-${account.id}-${p.organ}`, type: "Organ pledge", organ: p.organ, available: true });
    }
  }
  return JSON.stringify(rows);
}

export function useListedDonors() {
  const raw = useSyncExternalStore(subscribe, listedRaw, () => "[]");
  return useMemo(() => JSON.parse(raw), [raw]);
}
