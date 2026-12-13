import { useSyncExternalStore } from "react";

const noop = () => () => {};

// false on the server and during hydration, true once the browser has taken over.
// Pages that read localStorage wait for this so the first paint matches the server.
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}