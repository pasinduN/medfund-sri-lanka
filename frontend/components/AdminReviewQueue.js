"use client";

import { useState } from "react";
import AdminDocumentViewer, { toBlobUrl } from "./AdminDocumentViewer";
import { formatRs } from "@/lib/format";

const CHECK_LABELS = {
  stamp: "Hospital stamp",
  signature: "Doctor signature",
  duplicate: "Duplicate check",
  edits: "Image edits",
};

const ICONS = { pass: "✓", warn: "!", fail: "✕" };

const DECISIONS = {
  approved: "✓ Approved — campaign is live",
  rejected: "✕ Rejected",
  info: "✉ More documents requested",
};

// Every photo is checked by a person before it can appear on the public page
const PHOTO_CHECKS = "Check: it is really this patient (matches age / NIC), consent ticked, no wounds or blood, no child's school name or uniform.";

const DOC_LABELS = {
  medicalReports: "📄 Medical reports",
  hospitalBills: "🧾 Hospital bills",
  doctorLetter: "🖊 Doctor's recommendation",
  costEstimate: "💰 Cost estimate",
  gnCertificate: "🏛 GN certificate",
};

// The 5 documents, opened one by one. Missing ones are shown too, so nothing is overlooked.
function ApplicationDocuments({ documents }) {
  const [open, setOpen] = useState(null); // { doc, url }
  const show = (doc) => setOpen({ doc, url: toBlobUrl(doc.data) });
  const close = () => {
    URL.revokeObjectURL(open.url);
    setOpen(null);
  };
  const byKey = Object.fromEntries(documents.map((d) => [d.key, d]));
  const missing = Object.keys(DOC_LABELS).filter((key) => !byKey[key]).length;

  return (
    <div className="app-docs">
      <div className="pmeta">
        📎 {documents.length} of {Object.keys(DOC_LABELS).length} documents sent
        {missing > 0 && <b className="app-docs-missing"> · {missing} missing</b>}
      </div>
      <div className="app-doc-row">
        {Object.entries(DOC_LABELS).map(([key, label]) =>
          byKey[key] ? (
            <button key={key} type="button" className="app-doc" onClick={() => show(byKey[key])}>
              {label} <small>{byKey[key].type === "pdf" ? "PDF" : "Photo"} · open</small>
            </button>
          ) : (
            <span key={key} className="app-doc none">{label} <small>not sent</small></span>
          ),
        )}
      </div>
      {open && <AdminDocumentViewer doc={open.doc} url={open.url} title={DOC_LABELS[open.doc.key]} onClose={close} />}
    </div>
  );
}

const photoKeys = (photos) => [photos.main && "main", ...photos.gallery.map((_, i) => `g${i}`)].filter(Boolean);

function ApplicationPhotos({ photos, hidden, onToggle }) {
  const [preview, setPreview] = useState(null);
  const all = [photos.main && { key: "main", src: photos.main, label: "Main photo · shown on the card" }, ...photos.gallery.map((src, i) => ({ key: `g${i}`, src, label: `Gallery ${i + 1}` }))].filter(Boolean);
  const shown = all.length - hidden.length;

  return (
    <div className="app-photos">
      <div className="pmeta">📷 {all.length} photo(s) · patient consent ✓ · {PHOTO_CHECKS}</div>
      {photos.public === false && (
        <div className="pmeta app-private">🔒 The patient asked: use the photos only for checking, don&apos;t show them on the site.</div>
      )}
      <div className="pmeta">
        {shown === 0 ? "The public card will show the patient's initials." : `${shown} photo(s) will be shown on the campaign page.`}
      </div>
      <div className="app-photo-row">
        {all.map((ph) => {
          const off = hidden.includes(ph.key);
          return (
            <figure key={ph.key} className={off ? "off" : ""}>
              <button type="button" onClick={() => setPreview(preview === ph.src ? null : ph.src)} aria-label={`View ${ph.label}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ph.src} alt={ph.label} />
              </button>
              <figcaption>{ph.label}</figcaption>
              <button type="button" className={`btn ${off ? "btn-ghost" : "btn-line-red"}`} onClick={() => onToggle(ph.key)}>
                {off ? "↩ Show it" : "✕ Don't show"}
              </button>
            </figure>
          );
        })}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {preview && <img className="app-photo-preview" src={preview} alt="Larger view" onClick={() => setPreview(null)} />}
    </div>
  );
}

export default function AdminReviewQueue({ applications }) {
  const [decisions, setDecisions] = useState({});
  // photos the admin decided not to show, per application, e.g. { "MED-…": ["g1"] }
  // TODO: send with the decision, so the server only publishes the approved photos
  // Showing photos is the admin's choice; if the patient asked to keep them private, all start hidden
  const [hiddenPhotos, setHiddenPhotos] = useState(() =>
    Object.fromEntries(applications.filter((a) => a.photos?.public === false).map((a) => [a.id, photoKeys(a.photos)])),
  );
  const togglePhoto = (id, key) =>
    setHiddenPhotos((prev) => {
      const list = prev[id] ?? [];
      return { ...prev, [id]: list.includes(key) ? list.filter((k) => k !== key) : [...list, key] };
    });

  // TODO: send each decision to PATCH /api/admin/applications/{id} once the backend exists
  const decide = (id, decision) => setDecisions((prev) => ({ ...prev, [id]: decision }));

  return (
    <>

      <div className="sec-head">
        <div>
          <h2>New patient applications</h2>
          <span className="si">AI results must be confirmed by a person before a campaign goes live</span>
        </div>
      </div>

      {applications.map((a) => {
        const decision = decisions[a.id];
        const hasFail = Object.values(a.checks).includes("fail");

        return (
          <div className="review" key={a.id}>
            <div>
              <div className="pname">
                {a.name}
                {a.urgent && <span className="vbadge" style={{ background: "var(--urgent-soft)", color: "var(--urgent)" }}>⚡ Urgent</span>}
                {hasFail && <span className="vbadge" style={{ background: "var(--urgent-soft)", color: "var(--urgent)" }}>⚠ AI flagged</span>}
              </div>
              <div className="pmeta">
                <b>{a.disease}</b> · {a.hospital} · 📍 {a.district} · {formatRs(a.need)}
              </div>
              <div className="pmeta">{a.id} · submitted {a.submitted}</div>
              <div className="checks">
                {Object.entries(a.checks).map(([key, result]) => (
                  <span key={key} className={`check ${result}`}>{ICONS[result]} {CHECK_LABELS[key]}</span>
                ))}
              </div>
              {a.documents ? (
                <ApplicationDocuments documents={a.documents} />
              ) : (
                <div className="pmeta">📎 Sample application · no files to open</div>
              )}
              {a.photos ? (
                <ApplicationPhotos photos={a.photos} hidden={hiddenPhotos[a.id] ?? []} onToggle={(key) => togglePhoto(a.id, key)} />
              ) : (
                <div className="pmeta">📷 No photos · the card will show the patient&apos;s initials</div>
              )}
            </div>

            <div className="actions">
              {decision ? (
                <>
                  <span className={`decision ${decision}`}>{DECISIONS[decision]}</span>
                  <button className="btn btn-ghost" onClick={() => decide(a.id, undefined)}>Undo</button>
                </>
              ) : (
                <>
                  <button className="btn btn-green" onClick={() => decide(a.id, "approved")} disabled={hasFail} title={hasFail ? "Resolve AI flags first" : ""} style={hasFail ? { opacity: 0.45 } : undefined}>
                    Approve
                  </button>
                  <button className="btn btn-ghost" onClick={() => decide(a.id, "info")}>Request info</button>
                  <button className="btn btn-red" onClick={() => decide(a.id, "rejected")}>Reject</button>
                </>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}