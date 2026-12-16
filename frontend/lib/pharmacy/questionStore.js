// Questions about a medicine at one pharmacy, answered by that pharmacy's pharmacist.
// Demo mode: saved in localStorage on top of the demo list.
// TODO: replace with /api/pharmacies/{id}/questions when the backend is ready
import { useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "medfund-questions";
export const MIN_QUESTION = 10;
export const MAX_QUESTION = 300;
export const MAX_ANSWER = 500;
// one person can wait on only a few questions per pharmacy at a time, to stop spam
export const MAX_OPEN_PER_PHARMACY = 3;

// open → waiting for the pharmacy · answered → shown to everyone
// dismissed → the pharmacy marked it not relevant · deleted → removed by the person who asked
export const QUESTION_STATUSES = ["open", "answered", "dismissed", "deleted"];

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();

const DEMO_QUESTIONS = [
  {
    id: "q-demo-1", medicineId: "m01", pharmacyId: "ph1", userId: "u2",
    text: "Do you also have Panadol in syrup for children?", date: daysAgo(12), status: "answered",
    answer: { text: "Yes, we have Panadol syrup too. It isn't listed yet — call us or ask in your order note and we'll add it.", by: "S. Wijesinghe", date: daysAgo(11) },
  },
  {
    id: "q-demo-2", medicineId: "m12", pharmacyId: "ph1", userId: "u2",
    text: "Do you keep Clexane in the fridge and deliver it cold?", date: daysAgo(6), status: "answered",
    answer: { text: "Yes. Clexane can be kept at room temperature, but we store it carefully and pack it well for delivery within Galle.", by: "S. Wijesinghe", date: daysAgo(6) },
  },
  {
    id: "q-demo-3", medicineId: "m09", pharmacyId: "ph1", userId: "u1",
    text: "Is there a cheaper generic of Losec 20 mg available?", date: daysAgo(1), status: "open",
  },
  {
    id: "q-demo-4", medicineId: "m11", pharmacyId: "ph2", userId: "u2",
    text: "Does the Ventolin come with a spacer?", date: daysAgo(20), status: "answered",
    answer: { text: "No, the spacer is sold separately. We have them in stock — ask when you order.", by: "M. Rasheed", date: daysAgo(19) },
  },
];

const listeners = new Set();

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

const merge = (raw) =>
  Object.values({ ...Object.fromEntries(DEMO_QUESTIONS.map((q) => [q.id, q])), ...savedById(raw) })
    .sort((a, b) => b.date.localeCompare(a.date));

function save(question) {
  const saved = savedById(readRaw());
  saved[question.id] = question;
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

// Questions are public once answered, so customers can't post phone numbers,
// emails or links in them (the pharmacy's own phone is already on its page)
const PHONE = /(?:\+?94|0)[\s-]?\d(?:[\s-]?\d){7,}/;
const LONG_NUMBER = /\d(?:[\s-]?\d){8,}/;
const EMAIL = /\S+@\S+\.\S+/;
const LINK = /(https?:\/\/|www\.)|\.(lk|com|net|org)\b/i;
export const hasContactDetails = (text) => [PHONE, LONG_NUMBER, EMAIL, LINK].some((re) => re.test(text));

// Returns an i18n key for the problem, or null when the question is fine
export function checkQuestion(text, openCount) {
  const clean = text.trim();
  if (clean.length < MIN_QUESTION) return "qa_err_short";
  if (clean.length > MAX_QUESTION) return "qa_err_long";
  if (hasContactDetails(clean)) return "qa_err_contact";
  if (openCount >= MAX_OPEN_PER_PHARMACY) return "qa_err_too_many";
  return null;
}

export function askQuestion({ medicineId, pharmacyId, userId, text }) {
  const question = {
    id: `q${Date.now().toString(36)}`,
    medicineId,
    pharmacyId,
    userId,
    text: text.trim(),
    date: new Date().toISOString(),
    status: "open",
  };
  return save(question) ? question : null;
}

export const answerQuestion = (question, text, by) =>
  save({
    ...question,
    status: "answered",
    answer: { text: text.trim(), by, date: question.answer?.date ?? new Date().toISOString(), ...(question.answer ? { editedOn: new Date().toISOString() } : {}) },
  });

export const dismissQuestion = (question) => save({ ...question, status: "dismissed" });
export const reopenQuestion = (question) => save({ ...question, status: question.answer ? "answered" : "open" });
export const deleteQuestion = (question) => save({ ...question, status: "deleted" });

export function useQuestions() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => merge(raw), [raw]);
}