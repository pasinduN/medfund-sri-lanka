"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";

const CHOICES = [7, 14, 30];

// The person who started a campaign can ask once for more time, e.g. when the surgery date moves
export default function ExtensionDialog({ onSend, onCancel }) {
  const { t } = useLanguage();
  const [days, setDays] = useState(14);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const submit = (e) => {
    e.preventDefault();
    onSend({ days, reason: new FormData(e.target).get("reason").trim() });
  };

  return (
    <div className="overlay on" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" role="dialog" aria-modal="true" aria-labelledby="ext-title" onSubmit={submit}>
        <h3 id="ext-title">⏳ {t("ext_h")}</h3>
        <p className="to">{t("ext_p")}</p>
        <div className="urgopt" role="radiogroup">
          {CHOICES.map((d) => (
            <label key={d}>
              <input type="radio" name="days" checked={days === d} onChange={() => setDays(d)} /> {t("ext_days").replace("{n}", d)}
            </label>
          ))}
        </div>
        <div className="field" style={{ margin: "14px 0" }}>
          <label htmlFor="ext-reason">{t("ext_reason")}</label>
          <textarea id="ext-reason" name="reason" rows={3} required placeholder={t("ext_reason_ph")} />
        </div>
        <div className="dialog-actions">
          <button type="submit" className="btn btn-blue">{t("ext_send")}</button>
          <button type="button" className="btn btn-soft" onClick={onCancel}>{t("cancel")}</button>
        </div>
      </form>
    </div>
  );
}
