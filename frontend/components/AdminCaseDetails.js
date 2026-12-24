"use client";

import Link from "next/link";
import { formatRs } from "@/lib/format";
import { daysLeftOf, raisedSoFar } from "@/lib/campaignStore";
import { patientNeeds } from "@/lib/needs";

// Everything the admin needs to call the hospital about a campaign, opened from a request card
export default function AdminCaseDetails({ patient: p, account, campaign }) {
  const needs = patientNeeds(p);
  const latest = p.updates?.[0];
  const rows = [
    ["Disease", p.disease],
    ["Hospital", p.hospital],
    ["Doctor", p.doctor],
    ["District", p.district],
    ["Registration no.", p.reg],
    ["Raised", `${formatRs(raisedSoFar(p, campaign))} of ${formatRs(p.need)}`],
    ["Days left", `${daysLeftOf(p, campaign)}${campaign.extraDays ? ` (includes ${campaign.extraDays} extra)` : ""}`],
    ["Also needs", [needs.blood && `${needs.bloodGroup} blood`, needs.organ && needs.organType].filter(Boolean).join(", ") || "—"],
  ];

  return (
    <details className="case-details">
      <summary>👁 View patient details</summary>
      <dl className="case-grid">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        <div>
          <dt>Started by</dt>
          <dd>
            {account.name}
            {account.phone && <> · <a href={`tel:${account.phone}`}>📞 {account.phone}</a></>}
          </dd>
        </div>
      </dl>
      {p.story && <p className="case-story">“{p.story}”</p>}
      {latest && (
        <p className="pmeta">
          Latest update · {latest[0]}: <b>{latest[1]}</b> — {latest[2]}
        </p>
      )}
      <p className="pmeta">☎️ Call {p.hospital} on its official number and ask for {p.doctor}&apos;s ward to confirm the details.</p>
      <Link className="btn btn-soft case-open" href={`/patients/${p.id}`} target="_blank">Open the public page ↗</Link>
    </details>
  );
}