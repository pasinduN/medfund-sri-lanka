"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatRs } from "@/lib/format";
import { formatDate } from "@/lib/dates";
import { notify } from "@/lib/notificationStore";
import { PHOTO_SIZES, shrinkPhoto } from "@/lib/pharmacy/photo";
import { addUse, leftOn, readPayouts, usePayouts } from "@/lib/payoutStore";

// MedFund medicine codes: the patient shows a code from their app, the pharmacy types it here,
// sees how much is left, gives the medicines and adds the bill. Nothing is shown before the code is typed.
// TODO: with the POS connection, the printed bill is sent to MedFund on its own
export default function PharmacyCredits({ pharmacy }) {
  const { t, lang } = useLanguage();
  const payouts = usePayouts();
  const [code, setCode] = useState("");
  const [found, setFound] = useState(null); // payout id
  const [error, setError] = useState("");
  const [bill, setBill] = useState(null);
  const [done, setDone] = useState("");

  const payout = payouts.find((p) => p.id === found);
  const visits = payouts
    .flatMap((p) => (p.uses ?? []).filter((u) => u.pharmacyId === pharmacy.id).map((u) => ({ ...u, patientName: p.patientName, code: p.code })))
    .sort((a, b) => b.date.localeCompare(a.date));

  const look = (e) => {
    e.preventDefault();
    setDone("");
    // forgive spaces, a missing "MF-" and lower-case letters
    const bare = code.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^MF(?=.{4}$)/, "");
    const typed = `MF-${bare}`;
    // any verified MedFund pharmacy can take any code
    const match = readPayouts().find((p) => p.code === typed && p.payTo === "pharmacy" && p.status === "approved");
    const problem = !match ? "cr_err_code" : leftOn(match) <= 0 ? "cr_err_used" : "";
    if (problem) {
      setError(t(problem));
      setFound(null);
      return;
    }
    setError("");
    setBill(null);
    setFound(match.id);
  };

  const pickBill = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.type === "application/pdf") {
        if (file.size > 1_000_000) throw new Error("ap_doc_too_big");
        const data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(file);
        });
        setBill({ name: file.name, type: "pdf", data });
      } else {
        setBill({ name: file.name, type: "image", data: await shrinkPhoto(file, PHOTO_SIZES.prescription) });
      }
    } catch (err) {
      setError(t(err.message));
    }
  };

  const give = (e) => {
    e.preventDefault();
    const amount = Number(new FormData(e.target).get("amount"));
    if (!amount || amount < 1) return setError(t("pay_err_amount"));
    if (amount > leftOn(payout)) return setError(t("pay_err_too_much").replace("{amount}", formatRs(leftOn(payout))));
    if (!bill) return setError(t("cr_err_bill"));
    try {
      const use = addUse(payout.id, { amount, bill, pharmacyId: pharmacy.id, pharmacyName: pharmacy.name });
      notify(payout.ownerId, "medicine_confirm", { amount, pharmacy: pharmacy.name, id: `${payout.id}-${use.id}` });
      setDone(t("cr_done").replace("{name}", payout.patientName));
      setFound(null);
      setCode("");
      setError("");
    } catch (err) {
      setError(t(err.message));
    }
  };

  return (
    <div className="panel ph-gap" data-focus="credits">
      <h3>💊 {t("cr_h")}</h3>
      <p className="muted-sm">{t("cr_p")}</p>

      <form className="cr-look" onSubmit={look}>
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MF-XXXX" aria-label={t("cr_code")} autoCapitalize="characters" />
        <button className="btn btn-blue" type="submit">{t("cr_check")}</button>
      </form>
      {error && <p className="form-error">{error}</p>}
      {done && <p className="form-info">✓ {done}</p>}

      {payout && (
        <form className="cr-found" onSubmit={give}>
          <div className="cr-facts">
            <div><span>{t("cr_patient")}</span><b>{payout.patientName}</b></div>
            <div><span>{t("cr_approved")}</span><b>{formatRs(payout.amount)}</b></div>
            <div><span>{t("cr_left")}</span><b>{formatRs(leftOn(payout))}</b></div>
          </div>
          {payout.note && <p className="muted-sm">“{payout.note}”</p>}
          <div className="field">
            <label htmlFor="cr-amount">{t("cr_bill_amount")}</label>
            <input id="cr-amount" name="amount" type="number" min="1" max={leftOn(payout)} required />
          </div>
          <label className={`up${bill ? " done" : ""}`}>
            <input type="file" accept="image/*,application/pdf" hidden onChange={pickBill} />
            {bill ? `✓ ${bill.name}` : `📎 ${t("cr_bill")}`}
          </label>
          <button className="btn btn-green" type="submit">✓ {t("cr_given")}</button>
        </form>
      )}

      {visits.length > 0 && (
        <ul className="hist pay-list cr-visits">
          {visits.map((v) => (
            <li key={v.id} data-focus={`visit-${v.id}`}>
              <span className="hico">💊</span>
              <div>
                <b>{v.patientName} · {formatRs(v.amount)}</b>
                <small>{v.code} · {formatDate(v.date.slice(0, 10), lang)}</small>
              </div>
              <span className={`status-pill ${v.status === "waiting_patient" || v.status === "mismatch" ? "paused" : ""}`}>{t(`cr_st_${v.status}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}