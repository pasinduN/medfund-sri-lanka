"use client";

import { useState, useSyncExternalStore } from "react";
import { useLanguage } from "./LanguageProvider";
import { installMode, showInstallPrompt, subscribeInstall } from "@/lib/installPrompt";

// A row for the side menu: "Install the MedFund app". It is always there until the app is
// installed. When the browser can't show its own install box (iPhone, some browsers, or Chrome
// hasn't offered it yet), the button explains how to install from the browser menu instead.
export default function InstallApp() {
  const { t } = useLanguage();
  const mode = useSyncExternalStore(subscribeInstall, installMode, () => "none");
  const [showHint, setShowHint] = useState(false);

  if (mode === "none" || mode === "installed") return null;

  const install = () => (mode === "prompt" ? showInstallPrompt() : setShowHint((v) => !v));

  return (
    <div className="dr-row pwa-install">
      <span>📲 {t("pwa_install_label")}</span>
      <button className="btn btn-blue" onClick={install} aria-expanded={mode === "prompt" ? undefined : showHint}>
        {t("pwa_install")}
      </button>
      {showHint && <p className="hint pwa-ios">{t(mode === "ios" ? "pwa_ios_hint" : "pwa_menu_hint")}</p>}
    </div>
  );
}