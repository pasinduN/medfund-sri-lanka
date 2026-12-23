// Chrome and Edge offer "install" once, early, with the beforeinstallprompt event.
// This file is loaded with the main layout (through PwaRegister), so the offer is never missed.
let installPrompt = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    emit();
  });
}

export const subscribeInstall = (callback) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};

// "installed" · "prompt" (we can show the browser's install box) · "ios" · "menu" (use the browser menu)
export function installMode() {
  const installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (installed) return "installed";
  if (installPrompt) return "prompt";
  if (/iphone|ipad|ipod/i.test(window.navigator.userAgent)) return "ios";
  return "menu";
}

export async function showInstallPrompt() {
  const prompt = installPrompt;
  installPrompt = null;
  if (prompt) await prompt.prompt();
  emit();
}