// Demo mode: reviews live in localStorage on top of the demo list.
// TODO: replace with /api/pharmacies/{id}/reviews when the backend is ready
import { useMemo, useSyncExternalStore } from "react";
import { todayISO } from "@/lib/dates";
import { DEMO_REVIEWS } from "./demoReviews";
import { deliveredOrders } from "./orderHistory";

const STORAGE_KEY = "medfund-reviews";
export const MAX_REVIEW_LENGTH = 500;
// 1 or 2 stars need a few words, so the pharmacy knows what went wrong
export const LOW_RATING = 2;
export const MIN_LOW_RATING_TEXT = 10;
export const REPORT_REASONS = ["rr_fake", "rr_rude", "rr_personal", "rr_wrong", "rr_other"];

const listeners = new Set();

// shown → visible (reports only flag it for the admin) · hidden → removed by the admin · deleted → removed by its writer
export const REVIEW_STATUSES = ["shown", "hidden", "deleted"];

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

// Reviews saved by Commit 29 had status "reported" and no list of reports
function upgrade(review) {
  if (review.status !== "reported") return { reports: [], ...review };
  return { ...review, status: "shown", reports: review.reports ?? [{ userId: "unknown", reason: "rr_other", date: review.date }] };
}

const merge = (raw) =>
  Object.values({ ...Object.fromEntries(DEMO_REVIEWS.map((r) => [r.id, r])), ...savedById(raw) }).map(upgrade);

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
    () => all.filter((r) => r.pharmacyId === pharmacyId && r.status === "shown").sort((a, b) => b.date.localeCompare(a.date)),
    [all, pharmacyId],
  );
}

// Reviews waiting for the admin, the most-reported first
export function useReportedReviews() {
  const all = useAllReviews();
  return useMemo(
    () => all.filter((r) => r.status === "shown" && r.reports.length > 0).sort((a, b) => b.reports.length - a.reports.length),
    [all],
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

// Delivered orders from this pharmacy that the customer hasn't reviewed yet.
// A review the admin hid still counts, so it can't simply be written again.
export function reviewableOrders(userId, pharmacyId, reviews) {
  if (!userId) return [];
  const done = new Set(reviews.filter((r) => r.status !== "deleted").map((r) => r.orderId));
  return deliveredOrders(userId, pharmacyId).filter((o) => !done.has(o.id));
}

// Returns an i18n error key, or "" when the review can be saved
export function checkReview(stars, text) {
  if (!stars) return "rv_err_stars";
  if (stars <= LOW_RATING && text.trim().length < MIN_LOW_RATING_TEXT) return "rv_err_low_text";
  return "";
}

const cleanText = (text) => text.trim().slice(0, MAX_REVIEW_LENGTH);

export const addReview = ({ pharmacyId, orderId, user, stars, text }) =>
  save({
    id: `r${Date.now()}`,
    pharmacyId,
    orderId,
    userId: user.id,
    userName: shortName(user.name),
    stars,
    text: cleanText(text),
    date: todayISO(),
    status: "shown",
    reports: [],
  });

// The writer can change their review; reports made about the old words no longer apply
export const editReview = (review, { stars, text }) =>
  save({ ...review, stars, text: cleanText(text), editedOn: todayISO(), reports: [] });

export const deleteReview = (review) => save({ ...review, status: "deleted" });

export const replyToReview = (review, text) =>
  save({ ...review, reply: text.trim() ? { text: cleanText(text), date: todayISO() } : undefined });

// One report per person. A report never hides a review by itself: it puts it in the admin's queue.
export const hasReported = (review, userId) => review.reports.some((r) => r.userId === userId);

export const reportReview = (review, userId, reason) =>
  hasReported(review, userId) ? true : save({ ...review, reports: [...review.reports, { userId, reason, date: todayISO() }] });

export const undoReport = (review, userId) => save({ ...review, reports: review.reports.filter((r) => r.userId !== userId) });

// Admin decisions. "keep" clears the reports; "hide" takes the review off the page and out of the average;
// "show" puts back a review that was hidden by mistake.
export const keepReview = (review) => save({ ...review, status: "shown", reports: [], checkedOn: todayISO() });
export const hideReview = (review) => save({ ...review, status: "hidden", checkedOn: todayISO() });
export const showReview = (review) => save({ ...review, status: "shown", reports: [], checkedOn: todayISO() });