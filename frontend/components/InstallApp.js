"use client";

import { useState, useSyncExternalStore } from "react";
import { useLanguage } from "./LanguageProvider";

// Chrome and Edge fire "beforeinstallprompt" once, early, so it's caught as soon as this file loads
let installPrompt = null;
const listeners = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    listeners.forEach((l) => l());
  });
}

const subscribe = (callback) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};

function readMode() {
  const installed = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (installed) return "installed";
  if (installPrompt) return "prompt";
  // iPhones and iPads have no install button; people add it from Safari's Share menu
  if (/iphone|ipad|ipod/i.test(window.navigator.userAgent)) return "ios";
  return "none";
}

// A row for the side menu: "Install the MedFund app"
export default function InstallApp() {
  const { t } = useLanguage();
  const mode = useSyncExternalStore(subscribe, readMode, () => "none");
  const [showHint, setShowHint] = useState(false);

  if (mode === "none" || mode === "installed") return null;

  const install = async () => {
    if (mode === "ios") return setShowHint((v) => !v);
    const prompt = installPrompt;
    installPrompt = null;
    await prompt.prompt();
    listeners.forEach((l) => l());
  };

  return (
    <div className="dr-row pwa-install">
      <span>📲 {t("pwa_install_label")}</span>
      <button className="btn btn-blue" onClick={install} aria-expanded={mode === "ios" ? showHint : undefined}>
        {t("pwa_install")}
      </button>
      {mode === "ios" && showHint && <p className="hint pwa-ios">{t("pwa_ios_hint")}</p>}
    </div>
  );
}