"use client";

import { useState } from "react";
import AdminCaseDetails from "./AdminCaseDetails";
import AdminDocumentViewer, { toBlobUrl } from "./AdminDocumentViewer";
import { useLanguage } from "./LanguageProvider";
import { formatDate } from "@/lib/dates";
import { formatRs } from "@/lib/format";
import { readCampaignRecord } from "@/lib/campaignStore";
import { notify } from "@/lib/notificationStore";
import { paidOut, updatePayout, updateUse, usePayouts } from "@/lib/payoutStore";

// Admin: requests to release campaign money early, and pharmacies waiting to be paid back
export default function AdminPayouts({ patientById, accounts }) {
  const { t, lang } = useLanguage();
  const payouts = usePayouts();
  const [open, setOpen] = useState(null); // { doc, url, title }
  const pending = payouts.filter((p) => p.status === "pending");
  // pharmacy visits the patient agreed to (or that don't match and need a call)
  const toSettle = payouts.flatMap((p) =>
    (p.uses ?? []).filter((u) => u.status === "confirmed" || u.status === "mismatch").map((u) => ({ payout: p, use: u })),
  );

  const decide = (p, yes) => {
    updatePayout(p.id, { status: yes ? "approved" : "rejected", decidedOn: new Date().toISOString() });
    if (!yes) return notify(p.ownerId, "payout_rejected", { amount: p.amount, id: p.id });
    // only the patient gets the code; no pharmacy is told, any MedFund pharmacy can take it
    if (p.payTo === "pharmacy") {
      notify(p.ownerId, "payout_pharmacy", { amount: p.amount, code: p.code, id: p.id });
    } else {
      notify(p.ownerId, "payout_hospital", { amount: p.amount, hospital: p.hospital, id: p.id });
    }
  };

  const openBill = (doc, title) => setOpen({ doc, url: toBlobUrl(doc.data), title });
  const close = () => {
    URL.revokeObjectURL(open.url);
    setOpen(null);
  };

  return (
    <>
      <div className="sec-head" data-focus="payouts"><h2>Money requests</h2></div>
      {pending.length === 0 && <p className="muted-sm admin-empty">No one is asking for money right now.</p>}
      {pending.map((p) => {
        const patient = patientById(p.patientId);
        const account = accounts.find((a) => a.id === p.ownerId);
        const campaign = account ? readCampaignRecord(account.id)?.campaign : null;
        return (
          <div className="review" key={p.id} data-focus={`payout-${p.id}`}>
            <div>
              <div className="pname">
                {formatRs(p.amount)} for {p.patientName}
                <span className="status-pill paused">{p.payTo === "pharmacy" ? "💊 Medicines at a pharmacy" : "🏥 Pay the hospital"}</span>
              </div>
              <div className="pmeta">
                <b>{t(p.reason)}</b> · {p.payTo === "pharmacy" ? "medicines from any MedFund pharmacy" : `to ${p.hospital}`} · asked {formatDate(p.date.slice(0, 10), lang)}
              </div>
              {p.note && <div className="pmeta">“{p.note}”</div>}
              <div className="pmeta">Already paid out for this patient: {formatRs(paidOut(payouts, p.patientId))}</div>
              <div className="pmeta">
                📎 <button className="linkbtn" onClick={() => openBill(p.bill, `Bill · ${p.patientName}`)}>Open the bill ({p.bill.name})</button>
              </div>
              <div className="pmeta">Call the hospital or pharmacy to check the bill. Money is never paid to the patient.</div>
              {patient && account && campaign && <AdminCaseDetails patient={patient} account={account} campaign={campaign} />}
            </div>
            <div className="actions">
              <button className="btn btn-green" onClick={() => decide(p, true)}>Approve</button>
              <button className="btn btn-ghost" onClick={() => decide(p, false)}>Say no</button>
            </div>
          </div>
        );
      })}

      {toSettle.length > 0 && (
        <>
          <div className="sec-head"><h2>Pharmacies to pay back</h2></div>
          {toSettle.map(({ payout, use }) => (
            <div className="review" key={use.id} data-focus={`settle-${payout.id}-${use.id}`}>
              <div>
                <div className="pname">
                  {formatRs(use.amount)} to {use.pharmacyName}
                  {use.status === "mismatch" && <span className="status-pill closed-pill">Amounts don&apos;t match</span>}
                </div>
                <div className="pmeta">Medicines for {payout.patientName} · code {payout.code} · {formatDate(use.date.slice(0, 10), lang)}</div>
                <div className="pmeta">
                  Pharmacy&apos;s bill: <b>{formatRs(use.amount)}</b> · patient typed: <b>{formatRs(use.patientAmount)}</b>
                </div>
                <div className="pmeta">
                  📎 <button className="linkbtn" onClick={() => openBill(use.bill, `Pharmacy bill · ${use.pharmacyName}`)}>Open the pharmacy&apos;s bill</button>
                </div>
                {use.status === "mismatch" && <div className="pmeta">Call the patient and the pharmacy before paying.</div>}
              </div>
              <div className="actions">
                <button className="btn btn-green" onClick={() => updateUse(payout.id, use.id, { status: "settled" })}>Paid the pharmacy</button>
              </div>
            </div>
          ))}
        </>
      )}

      {open && <AdminDocumentViewer doc={open.doc} url={open.url} title={open.title} onClose={close} />}
    </>
  );
}
