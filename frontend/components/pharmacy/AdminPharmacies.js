"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { todayISO } from "@/lib/dates";
import { notify } from "@/lib/notificationStore";
import { REJECT_REASONS, savePharmacy, usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { setCatalogRequestStatus, useCatalogRequests } from "@/lib/pharmacy/catalogRequests";
import { hideReview, keepReview, showReview, useAllReviews, useReportedReviews } from "@/lib/pharmacy/reviewStore";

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
    <div className="ph-admin-row" data-focus={`pharmacy-${pharmacy.id}`} data-focus-name={`pharmacy-name:${pharmacy.name}`}>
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

// Medicines pharmacies uploaded that aren't in the MedFund list yet.
// TODO: "Added" will open a form that creates the catalog entry once the backend is ready;
// in the demo the entry is added by hand in lib/pharmacy/medicineCatalog.js
function CatalogRequests() {
  const open = useCatalogRequests().filter((r) => r.status === "open");

  const resolve = (request, status) => {
    setCatalogRequestStatus(request.id, status);
    const name = [request.brand, request.strength].filter(Boolean).join(" ");
    if (request.accountId) notify(request.accountId, status === "added" ? "catalog_added" : "catalog_dismissed", { name });
  };

  return (
    <section className="panel ph-admin-group" data-focus="catalog">
      <h3>Medicines to add to the list ({open.length})</h3>
      {open.length === 0 && <p>Nothing here.</p>}
      {open.map((r) => (
        <div key={r.id} className="ph-admin-row">
          <div className="who">
            <b>{[r.brand, r.strength].filter(Boolean).join(" ") || "No name given — look up the barcode"}</b>
            {(r.form || r.pack) && <small>{[r.form, r.pack].filter(Boolean).join(" · ")}</small>}
            <small>
              Barcode {r.barcode || "—"} · from {r.pharmacyName}
              {r.source === "pos" && " · sent by their POS system"} · {r.sentOn}
            </small>
          </div>
          <div className="acts">
            <button className="btn btn-green" onClick={() => resolve(r, "added")}>✓ Added to list</button>
            <button className="btn btn-soft" onClick={() => resolve(r, "dismissed")}>✕ Dismiss</button>
          </div>
        </div>
      ))}
    </section>
  );
}

// Reviews customers reported. A report never hides anything by itself: the admin reads the review
// and decides. The number of reports and their reasons help, but many reports can also come from
// one pharmacy making fake accounts, so the decision stays with a person.
function ReportedReviews({ pharmacies }) {
  const { t } = useLanguage();
  const reported = useReportedReviews();
  const hidden = useAllReviews().filter((r) => r.status === "hidden");
  const nameOf = (id) => pharmacies.find((p) => p.id === id)?.name ?? id;

  const reasonCounts = (review) =>
    Object.entries(review.reports.reduce((acc, r) => ({ ...acc, [r.reason]: (acc[r.reason] ?? 0) + 1 }), {}))
      .map(([reason, n]) => `${t(reason)} ×${n}`)
      .join(", ");

  return (
    <section className="panel ph-admin-group" id="reported-reviews">
      <h3>Reported reviews ({reported.length})</h3>
      {reported.length === 0 && <p>Nothing here.</p>}
      {reported.map((r) => (
        <div key={r.id} className="ph-admin-row">
          <div className="who">
            <b>{"★".repeat(r.stars)} · {r.userName} · ⚑ {r.reports.length} {r.reports.length === 1 ? "report" : "reports"}</b>
            <small>“{r.text || "Stars only, no words"}”</small>
            <small>Why: {reasonCounts(r)}</small>
            <small>About {nameOf(r.pharmacyId)} · written {r.date}</small>
          </div>
          <div className="acts">
            <button className="btn btn-soft" onClick={() => hideReview(r)}>🙈 Hide review</button>
            <button className="btn btn-green" onClick={() => keepReview(r)}>✓ Keep it</button>
          </div>
        </div>
      ))}

      {hidden.length > 0 && (
        <>
          <h3 className="ph-admin-sub">Hidden reviews ({hidden.length})</h3>
          {hidden.map((r) => (
            <div key={r.id} className="ph-admin-row">
              <div className="who">
                <b>{"★".repeat(r.stars)} · {r.userName}</b>
                <small>“{r.text || "Stars only, no words"}”</small>
                <small>About {nameOf(r.pharmacyId)} · hidden {r.checkedOn}</small>
              </div>
              <div className="acts">
                <button className="btn btn-soft" onClick={() => showReview(r)}>↩ Show again</button>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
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
        <CatalogRequests />
        <ReportedReviews pharmacies={pharmacies} />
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