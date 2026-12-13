"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { todayISO } from "@/lib/dates";
import { notify } from "@/lib/notificationStore";
import { REJECT_REASONS, savePharmacy, usePharmacies } from "@/lib/pharmacy/pharmacyStore";

const NMRA_LIST_URL = "https://www.nmra.gov.lk/announcements/list-of-licensed-retail-pharmacies-in-sri-lanka";

// Admin screens stay in English, like the rest of the admin dashboard
const GROUPS = [
  { status: "pending", title: "Waiting for review" },
  { status: "verified", title: "Verified pharmacies" },
  { status: "suspended", title: "Suspended" },
  { status: "rejected", title: "Rejected" },
];

function update(pharmacy, status, noteType, reason = "") {
  savePharmacy({ ...pharmacy, status, reason, reviewedOn: todayISO() });
  // demo pharmacies without a login have no one to notify
  if (pharmacy.accountId) notify(pharmacy.accountId, noteType);
}

function RejectControl({ pharmacy }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState(REJECT_REASONS[0]);
  return (
    <>
      <select aria-label="Reject reason" value={reason} onChange={(e) => setReason(e.target.value)}>
        {REJECT_REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}
      </select>
      <button className="btn btn-soft" onClick={() => update(pharmacy, "rejected", "pharmacy_rejected", reason)}>✕ Reject</button>
    </>
  );
}

function Actions({ pharmacy }) {
  switch (pharmacy.status) {
    case "pending":
      return (
        <>
          <button className="btn btn-green" onClick={() => update(pharmacy, "verified", "pharmacy_verified")}>✓ Verify</button>
          <RejectControl pharmacy={pharmacy} />
        </>
      );
    case "verified":
      return <button className="btn btn-soft" onClick={() => update(pharmacy, "suspended", "pharmacy_suspended")}>⏸ Suspend</button>;
    case "suspended":
      return <button className="btn btn-blue" onClick={() => update(pharmacy, "verified", "pharmacy_restored")}>↩ Restore</button>;
    default:
      return null;
  }
}

function PharmacyRow({ pharmacy }) {
  const { t } = useLanguage();
  return (
    <div className="ph-admin-row">
      <div className="who">
        <b>{pharmacy.status === "verified" ? <Link href={`/pharmacies/${pharmacy.id}`}>{pharmacy.name}</Link> : pharmacy.name}</b> · {pharmacy.district}
        <small>Licence {pharmacy.licenceNo} · {pharmacy.pharmacistName} ({pharmacy.pharmacistRegNo})</small>
        <small>{pharmacy.address} · {pharmacy.phone} · sent {pharmacy.submittedOn}</small>
        {pharmacy.status === "rejected" && <small>Reason: {t(pharmacy.reason)}</small>}
      </div>
      <div className="acts"><Actions pharmacy={pharmacy} /></div>
    </div>
  );
}

// `embedded` shows just the lists, for the Pharmacies tab inside the admin dashboard
export default function AdminPharmacies({ embedded = false }) {
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacies = usePharmacies();

  let body;
  if (!hydrated) {
    body = <div className="skeleton" style={{ height: 220 }} />;
  } else if (user?.role !== "admin") {
    body = <div className="panel"><p>Only MedFund admins can see this page.</p></div>;
  } else {
    body = (
      <>
        <div className="form-info">
          Check every licence number against the NMRA list before verifying.{" "}
          <a href={NMRA_LIST_URL} target="_blank" rel="noopener noreferrer">Open the NMRA licence list ↗</a>
        </div>
        {GROUPS.map((group) => {
          const items = pharmacies.filter((p) => p.status === group.status);
          return (
            <section key={group.status} className="panel ph-admin-group">
              <h3>{group.title} ({items.length})</h3>
              {items.length === 0 ? <p>Nothing here.</p> : items.map((p) => <PharmacyRow key={p.id} pharmacy={p} />)}
            </section>
          );
        })}
      </>
    );
  }

  if (embedded) return body;

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>🏪 Pharmacy verification</h2></div>
        <Link className="btn btn-soft" href="/admin">← Review queue</Link>
      </div>
      {body}
    </div>
  );
}