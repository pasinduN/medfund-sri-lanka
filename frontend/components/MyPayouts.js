"use client";

import { useState } from "react";
import { useLanguage } from "./LanguageProvider";
import PayoutDialog from "./PayoutDialog";
import { formatDate } from "@/lib/dates";
import { formatRs } from "@/lib/format";
import { raisedSoFar } from "@/lib/campaignStore";
import { notifyAdmins } from "@/lib/notificationStore";
import { addPayout, leftOn, paidOut, updateUse, usePayouts, waitingOut } from "@/lib/payoutStore";

const STATUS = {
  pending: ["paused", "pay_st_pending"],
  approved: ["", "pay_st_approved"],
  rejected: ["closed-pill", "pay_st_rejected"],
};

// The pharmacy said it gave medicines; the patient types the amount on their own bill to agree
function ConfirmVisit({ payout, use }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const typed = Number(new FormData(e.target).get("amount"));
    if (!typed) return setError(t("pay_err_amount"));
    const same = typed === use.amount;
    updateUse(payout.id, use.id, { patientAmount: typed, status: same ? "confirmed" : "mismatch" });
    const params = { pharmacy: use.pharmacyName, amount: use.amount, patient: payout.patientName, id: `${payout.id}-${use.id}` };
    notifyAdmins(same ? "credit_used" : "credit_mismatch", { ...params, typed });
  };

  return (
    <form className="visit-confirm" onSubmit={submit} data-focus={`visit-${use.id}`}>
      <p>{t("visit_q").replace("{pharmacy}", use.pharmacyName)}</p>
      <div className="visit-row">
        <input name="amount" type="number" min="1" required placeholder={t("visit_ph")} aria-label={t("visit_ph")} />
        <button className="btn btn-green" type="submit">{t("visit_send")}</button>
      </div>
      {error && <p className="form-error">{error}</p>}
    </form>
  );
}

// Inside "My campaign": what's been raised, what's already been paid out, and asking for more
export default function MyPayouts({ patient, campaign, user, locked }) {
  const { t, lang } = useLanguage();
  const payouts = usePayouts();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const mine = payouts.filter((p) => p.patientId === patient.id);
  const raised = raisedSoFar(patient, campaign);
  const paid = paidOut(payouts, patient.id);
  const waiting = waitingOut(payouts, patient.id);
  const available = Math.max(0, raised - paid - waiting);

  const send = (request) => {
    try {
      const saved = addPayout({ ...request, patientId: patient.id, patientName: patient.name, hospital: patient.hospital, ownerId: user.id });
      notifyAdmins("payout_request", { name: patient.name, amount: saved.amount, id: saved.id });
      setAsking(false);
      setError("");
    } catch (err) {
      setError(t(err.message));
    }
  };

  return (
    <div className="payouts">
      <div className="pay-sums">
        <div><span>{t("pay_sum_paid")}</span><b>{formatRs(paid)}</b></div>
        <div><span>{t("pay_sum_waiting")}</span><b>{formatRs(waiting)}</b></div>
        <div><span>{t("pay_sum_left")}</span><b>{formatRs(available)}</b></div>
      </div>
      {!locked && (
        <button className="btn btn-soft" disabled={available < 1} onClick={() => setAsking(true)}>💳 {t("pay_btn")}</button>
      )}
      {error && <p className="form-error">{error}</p>}

      {mine.length > 0 && (
        <ul className="hist pay-list">
          {mine.map((p) => {
            const [pill, label] = STATUS[p.status];
            return (
              <li key={p.id} data-focus={`payout-${p.id}`}>
                <span className="hico">{p.payTo === "pharmacy" ? "💊" : "🏥"}</span>
                <div>
                  <b>{formatRs(p.amount)} · {t(p.reason)}</b>
                  <small>
                    {p.payTo === "pharmacy" ? t("pay_any_pharmacy") : p.hospital} · {formatDate(p.date.slice(0, 10), lang)}
                  </small>
                  {p.payTo === "pharmacy" && p.status === "approved" && leftOn(p) > 0 && (
                    <>
                      <small className="pay-code-box">
                        {t("pay_collect")} <b>{p.code}</b>
                      </small>
                      <small>{t("pay_left").replace("{amount}", formatRs(leftOn(p)))}</small>
                    </>
                  )}
                  {(p.uses ?? []).map((u) =>
                    u.status === "waiting_patient" ? (
                      <ConfirmVisit key={u.id} payout={p} use={u} />
                    ) : (
                      <small key={u.id}>
                        💊 {u.pharmacyName} · {formatRs(u.patientAmount)} · {formatDate(u.date.slice(0, 10), lang)} · {t(`cr_st_${u.status}`)}
                      </small>
                    ),
                  )}
                  {p.status === "rejected" && p.why && <small>{p.why}</small>}
                </div>
                <span className={`status-pill ${pill}`}>{t(label)}</span>
              </li>
            );
          })}
        </ul>
      )}

      {asking && <PayoutDialog patient={patient} available={available} onSend={send} onCancel={() => setAsking(false)} />}
    </div>
  );
}
