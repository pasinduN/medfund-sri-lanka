"use client";

import { useEffect, useRef, useState } from "react";
import { useLanguage } from "./LanguageProvider";

// Asks before a demo button closes a campaign, so one wrong tap can't end it.
// The person has to tick "I understand" before the red button works.
export default function DemoCloseDialog({ title, intro, points, confirmLabel, onConfirm, onCancel }) {
  const { t } = useLanguage();
  const [agreed, setAgreed] = useState(false);
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="overlay on" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="demo-close-title">
        <h3 id="demo-close-title">{title}</h3>
        <p className="to">{intro}</p>
        <ul className="goal-dlg-list">
          {points.map((p) => <li key={p}>{p}</li>)}
        </ul>
        <label className="anon goal-dlg-tick">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> {t("goal_dlg_agree")}
        </label>
        <div className="dialog-actions">
          <button className="btn btn-red" disabled={!agreed} onClick={onConfirm}>{confirmLabel}</button>
          <button ref={cancelRef} className="btn btn-soft" onClick={onCancel}>{t("cancel")}</button>
        </div>
      </div>
    </div>
  );
}
