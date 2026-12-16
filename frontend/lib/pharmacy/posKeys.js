// API keys that let a pharmacy's POS system send stock to MedFund, plus a log of what it sent.
// Like a password, a key is shown in full only once. We keep only its SHA-256 hash and
// the first/last few characters, so a stolen copy of this data can't be used to log in.
// TODO: with the backend, create, hash and check keys on the server, never in the browser
import { useMemo, useSyncExternalStore } from "react";

const STORAGE_KEY = "medfund-pos";
export const KEY_PREFIX = "mfpos_";
export const MAX_ACTIVE_KEYS = 3;
const LOG_SIZE = 20;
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
    return raw ? JSON.parse(raw) : { keys: [], log: [] };
  } catch {
    return { keys: [], log: [] };
  }
}

function write(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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

async function sha256(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function randomHex(length) {
  const bytes = crypto.getRandomValues(new Uint8Array(length / 2));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export const maskKey = (key) => `${key.start}…${key.end}`;
export const isActive = (key) => !key.revokedOn;

// Makes a new key and returns it in full. This is the only time anyone sees the whole key.
export async function createKey(pharmacyId, name) {
  const data = parse(readRaw());
  if (data.keys.filter((k) => k.pharmacyId === pharmacyId && isActive(k)).length >= MAX_ACTIVE_KEYS) return null;
  const secret = `${KEY_PREFIX}${randomHex(40)}`;
  const key = {
    id: `k${Date.now().toString(36)}`,
    pharmacyId,
    name: name.trim(),
    start: secret.slice(0, 10),
    end: secret.slice(-4),
    hash: await sha256(secret),
    createdOn: new Date().toISOString(),
    lastUsed: null,
    revokedOn: null,
  };
  return write({ ...data, keys: [...data.keys, key] }) ? secret : null;
}

export function revokeKey(keyId) {
  const data = parse(readRaw());
  return write({ ...data, keys: data.keys.map((k) => (k.id === keyId ? { ...k, revokedOn: new Date().toISOString() } : k)) });
}

// Finds the key a request was made with, or null. Revoked keys still match, so the
// caller can say "this key was turned off" instead of just "wrong key".
export async function findKey(secret) {
  if (!secret?.startsWith(KEY_PREFIX)) return null;
  const hash = await sha256(secret);
  return parse(readRaw()).keys.find((k) => k.hash === hash) ?? null;
}

export function recordSync(entry) {
  const data = parse(readRaw());
  const now = new Date().toISOString();
  write({
    keys: data.keys.map((k) => (k.id === entry.keyId ? { ...k, lastUsed: now } : k)),
    log: [{ ...entry, date: now }, ...data.log].slice(0, LOG_SIZE * 10),
  });
}

export function usePos(pharmacyId) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  return useMemo(() => {
    const data = parse(raw);
    return {
      keys: data.keys.filter((k) => k.pharmacyId === pharmacyId),
      log: data.log.filter((l) => l.pharmacyId === pharmacyId).slice(0, LOG_SIZE),
    };
  }, [raw, pharmacyId]);
}