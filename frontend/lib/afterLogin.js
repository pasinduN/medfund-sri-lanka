// Remembers which page sent someone to log in, so they come back to it afterwards
// (for example the medicine they were about to order). Kept for this tab only.
const KEY = "medfund-after-login";

// Only pages on this site, never a link to another site
const isSafe = (path) => typeof path === "string" && path.startsWith("/") && !path.startsWith("//");

export function rememberPage(path) {
  try {
    if (isSafe(path)) sessionStorage.setItem(KEY, path);
  } catch {
    // private mode: they just land on the usual page after logging in
  }
}

export function takeRememberedPage() {
  try {
    const path = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return isSafe(path) ? path : null;
  } catch {
    return null;
  }
}