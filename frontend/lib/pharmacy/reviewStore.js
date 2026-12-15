// Demo mode: reviews live in localStorage on top of the demo list.
// TODO: replace with /api/pharmacies/{id}/reviews when the backend is ready
import { useMemo, useSyncExternalStore } from "react";
import { todayISO } from "@/lib/dates";
import { DEMO_REVIEWS } from "./demoReviews";
import { deliveredOrders } from "./orderHistory";

const STORAGE_KEY = "medfund-reviews";
export const MAX_REVIEW_LENGTH = 500;
const listeners = new Set();

// shown → visible · reported → still visible, waiting for the admin · hidden → removed by the admin
export const REVIEW_STATUSES = ["shown", "reported", "hidden"];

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

const merge = (raw) => Object.values({ ...Object.fromEntries(DEMO_REVIEWS.map((r) => [r.id, r])), ...savedById(raw) });

function save(review) {
  const saved = savedById(readRaw());
  saved[review.id] = review;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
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

// "Kamal Rathnayake" → "Kamal R." so reviews don't show full names
const shortName = (name) => {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};

export function useAllReviews() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => merge(raw), [raw]);
}

// Visible reviews for one pharmacy, newest first
export function usePharmacyReviews(pharmacyId) {
  const all = useAllReviews();
  return useMemo(
    () => all.filter((r) => r.pharmacyId === pharmacyId && r.status !== "hidden").sort((a, b) => b.date.localeCompare(a.date)),
    [all, pharmacyId],
  );
}

// { average: 4.3, count: 12, byStars: { 5: 7, 4: 3, ... } }
export function summarise(reviews) {
  const byStars = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  reviews.forEach((r) => byStars[r.stars]++);
  const count = reviews.length;
  const average = count ? Math.round((reviews.reduce((sum, r) => sum + r.stars, 0) / count) * 10) / 10 : 0;
  return { average, count, byStars };
}

// Delivered orders from this pharmacy that the customer hasn't reviewed yet
export function reviewableOrders(userId, pharmacyId, reviews) {
  if (!userId) return [];
  const done = new Set(reviews.map((r) => r.orderId));
  return deliveredOrders(userId, pharmacyId).filter((o) => !done.has(o.id));
}

export const addReview = ({ pharmacyId, orderId, user, stars, text }) =>
  save({
    id: `r${Date.now()}`,
    pharmacyId,
    orderId,
    userId: user.id,
    userName: shortName(user.name),
    stars,
    text: text.trim().slice(0, MAX_REVIEW_LENGTH),
    date: todayISO(),
    status: "shown",
  });

export const replyToReview = (review, text) =>
  save({ ...review, reply: text.trim() ? { text: text.trim().slice(0, MAX_REVIEW_LENGTH), date: todayISO() } : undefined });

export const reportReview = (review) => save({ ...review, status: "reported" });

export const setReviewStatus = (review, status) => save({ ...review, status });