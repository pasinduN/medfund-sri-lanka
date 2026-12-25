"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import { formatRs } from "@/lib/format";
import { PHOTO_SIZES, shrinkPhoto } from "@/lib/pharmacy/photo";

const REASONS = ["pay_r_medicine", "pay_r_tests", "pay_r_deposit", "pay_r_other"];
const MAX_PDF_BYTES = 1_000_000;

async function readBill(file) {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) throw new Error("ap_doc_too_big");
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("photo_err_read"));
      reader.readAsDataURL(file);
    });
    return { name: file.name, type: "pdf", data };
  }
  return { name: file.name, type: "image", data: await shrinkPhoto(file, PHOTO_SIZES.prescription) };
}

// Ask the MedFund team to release part of the money now, e.g. for this month's medicines
export default function PayoutDialog({ patient, available, onSend, onCancel }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState(REASONS[0]);
  const [payTo, setPayTo] = useState("hospital");
  const [bill, setBill] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setBill(await readBill(file));
    } catch (err) {
      setError(t(err.message));
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const amount = Number(form.get("amount"));
    if (!amount || amount < 1) return setError(t("pay_err_amount"));
    if (amount > available) return setError(t("pay_err_too_much").replace("{amount}", formatRs(available)));
    if (!bill) return setError(t("pay_err_bill"));
    onSend({ amount, reason, note: (form.get("note") ?? "").trim(), payTo, bill });
  };

  return (
    <div className="overlay on" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal pay-modal" role="dialog" aria-modal="true" aria-labelledby="pay-title" onSubmit={submit}>
        <h3 id="pay-title">💳 {t("pay_h")}</h3>
        <p className="to">{t("pay_p")}</p>
        <p className="form-info pay-available">{t("pay_available").replace("{amount}", formatRs(available))}</p>

        <div className="field">
          <label htmlFor="pay-amount">{t("pay_amount")}</label>
          <input id="pay-amount" name="amount" type="number" min="1" max={available} required placeholder="45000" />
        </div>

        <p className="pay-label">{t("pay_reason")}</p>
        <div className="urgopt" role="radiogroup">
          {REASONS.map((r) => (
            <label key={r}>
              <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} /> {t(r)}
            </label>
          ))}
        </div>

        <p className="pay-label">{t("pay_to")}</p>
        <div className="urgopt" role="radiogroup">
          <label>
            <input type="radio" name="payTo" checked={payTo === "hospital"} onChange={() => setPayTo("hospital")} />
            🏥 {t("pay_to_hospital").replace("{hospital}", patient.hospital)}
          </label>
          <label>
            <input type="radio" name="payTo" checked={payTo === "pharmacy"} onChange={() => setPayTo("pharmacy")} />
            💊 {t("pay_to_pharmacy")}
          </label>
        </div>
        {/* any verified MedFund pharmacy can take the code, so the patient isn't stuck if one shop has no stock */}
        {payTo === "pharmacy" && <p className="hint pay-shop">{t("pay_pharmacy_how")}</p>}

        <div className="field" style={{ marginTop: 12 }}>
          <label htmlFor="pay-note">{t("pay_note")}</label>
          <textarea id="pay-note" name="note" rows={2} placeholder={t("pay_note_ph")} />
        </div>

        <div className="field" style={{ marginTop: 12 }}>
          <label>{t("pay_bill")}</label>
          <label className={`up${bill ? " done" : ""}`}>
            <input type="file" accept="image/*,application/pdf" hidden onChange={pick} />
            {bill ? `✓ ${bill.name}` : `📎 ${t("pay_bill_pick")}`}
          </label>
          <small className="hint">{t("pay_bill_hint")}</small>
        </div>

        {error && <p className="form-error">{error}</p>}
        <div className="dialog-actions" style={{ marginTop: 14 }}>
          <button type="submit" className="btn btn-green">{t("pay_send")}</button>
          <button type="button" className="btn btn-soft" onClick={onCancel}>{t("cancel")}</button>
        </div>
      </form>
    </div>
  );
}
