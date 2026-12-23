"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLanguage } from "./LanguageProvider";
// loaded here, with the main layout, so the browser's install offer is caught early
import "@/lib/installPrompt";

function subscribeOnline(callback) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

// Turns on the service worker (only in the built site, so it never gets in the way while coding),
// tells people when they're offline, and offers a refresh when a new version is ready
export default function PwaRegister() {
  const { t } = useLanguage();
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [waiting, setWaiting] = useState(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // while coding (npm run dev), remove any service worker left by a built version,
    // so it can't serve old files
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => r.unregister()));
      return;
    }

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        // only offer a refresh when an older version is already running this page
        const offer = (worker) => worker && navigator.serviceWorker.controller && setWaiting(worker);
        offer(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => worker.state === "installed" && offer(worker));
        });
      })
      .catch(() => {
        // the site still works without it
      });

    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, []);

  return (
    <>
      {!online && (
        <div className="pwa-offline" role="status">📶 {t("pwa_offline")}</div>
      )}
      {waiting && (
        <div className="pwa-update" role="status">
          <span>✨ {t("pwa_update")}</span>
          <button className="btn btn-blue" onClick={() => waiting.postMessage({ type: "SKIP_WAITING" })}>{t("pwa_refresh")}</button>
          <button className="linkbtn" onClick={() => setWaiting(null)}>{t("pwa_later")}</button>
        </div>
      )}
    </>
  );
}