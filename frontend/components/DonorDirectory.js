"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "./LanguageProvider";
import { useAuth } from "./AuthProvider";
import { allAccounts } from "@/lib/demoAuth";
import { patientNeeds } from "@/lib/needs";
import { addOffer, useOffers } from "@/lib/offerStore";
import { useMyPatientId } from "@/lib/ownership";
import { useListedDonors } from "@/lib/donorStore";
import { notify, notifyAdmins } from "@/lib/notificationStore";

const FILTERS = [
  { key: "all", label: "f_all" },
  { key: "blood", label: "f_blood" },
  { key: "organ", label: "f_organ" },
  { key: "urgent", label: "f_urgent_resp" },
  { key: "available", label: "f_available" },
];

function matchesFilter(d, filter) {
  if (filter === "blood") return d.type === "Blood";
  if (filter === "organ") return d.type === "Organ pledge";
  if (filter === "urgent") return d.urgent;
  if (filter === "available") return d.available;
  return true;
}

// Only the family running a campaign can ask a donor for help, and only for what the patient needs.
// Blood: the donor gets a notification with the family's number.
// Organ pledge: the request goes to the MedFund team, who work with the hospital.
function AskButton({ donor, patient, asked }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isOrgan = donor.type === "Organ pledge";

  const ask = () => {
    const offer = addOffer({
      direction: "to_donor",
      kind: isOrgan ? "organ" : "blood",
      patientId: patient.id,
      patientName: patient.name,
      organType: isOrgan ? donor.organ : undefined,
      urgent: Boolean(patient.urgent),
      family: { userId: user.id, name: user.name, phone: user.phone },
      donor: { directoryId: donor.id, userId: donor.userId ?? null, name: donor.name, district: donor.district, bloodGroup: donor.group },
    });
    if (isOrgan) {
      notifyAdmins("organ_offer", { name: donor.name, organ: donor.organ, patient: patient.name, id: offer.id });
      return;
    }
    // registered donors carry their account; sample donors only if their demo account is on this browser
    const account = allAccounts().find((a) => a.id === donor.userId || (donor.sampleId ?? donor.id) === a.donorId);
    const params = { patient: patient.name, group: donor.group, phone: user.phone, patientId: patient.id };
    if (account) notify(account.id, patient.urgent ? "help_request_urgent" : "help_request", params);
  };

  return (
    <button className="btn btn-blue dir-ask" disabled={asked} onClick={ask}>
      {asked ? `✓ ${t("dir_asked")}` : `🙋 ${t(isOrgan ? "dir_ask_team" : "dir_ask")}`}
    </button>
  );
}

export default function DonorDirectory({ donors, patients = [] }) {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const myPatientId = useMyPatientId();
  const myPatient = patients.find((p) => p.id === myPatientId);
  const needs = myPatient ? patientNeeds(myPatient) : null;
  const askedIds = new Set(
    useOffers()
      .filter((o) => o.direction === "to_donor" && o.patientId === myPatientId)
      .map((o) => o.donor.directoryId),
  );
  // a family can ask blood donors if the patient needs blood, organ donors if they need an organ
  const canAsk = (d) => needs && (d.type === "Organ pledge" ? needs.organ : needs.blood);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [filter, setFilter] = useState(searchParams.get("filter") ?? "all");

  // registered donors join the sample list; a sample donor with a demo account follows that account
  // (hide my ad / remove my ad take them off the list)
  const registered = useListedDonors();
  const linked = new Map(registered.filter((d) => d.sampleId && d.type === "Blood").map((d) => [d.sampleId, d]));
  const all = [
    ...donors
      .filter((d) => linked.get(d.id)?.listed !== false)
      .map((d) => (linked.has(d.id) ? { ...d, userId: linked.get(d.id).userId, phone: linked.get(d.id).phone } : d)),
    ...registered.filter((d) => d.listed && !d.sampleId),
  ];

  const q = query.toLowerCase();
  const results = all
    .filter((d) => `${d.name} ${d.district} ${d.group} ${d.organ ?? ""}`.toLowerCase().includes(q))
    .filter((d) => matchesFilter(d, filter));

  return (
    <>
      <div className="list-tools">
        <div className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5C7885" strokeWidth="2.2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("dsearch_ph")}
          />
        </div>
        <div className="chips">
          {FILTERS.map((f) => (
            <button key={f.key} className={`chip ${filter === f.key ? "on" : ""}`} onClick={() => setFilter(f.key)}>
              {t(f.label)}
            </button>
          ))}
        </div>
      </div>

      {myPatient ? (
        <p className="form-info dir-note">🙋 {t("dir_owner_note").replace("{name}", myPatient.name)}</p>
      ) : (
        <p className="muted-sm dir-note">🔒 {t("dir_family_only")}</p>
      )}

      <div className="plist">
        {results.length === 0 && (
          <div className="empty">
            {t("no_donors")}
            <br />
            {t("no_donors_hint")}
          </div>
        )}

        {results.map((d) => {
          const isOrgan = d.type === "Organ pledge";
          return (
            <div className={`drow ${isOrgan ? "organ" : ""}`} key={d.id}>
              <div className="bg">{isOrgan ? "🫀" : d.group}</div>
              <div className="mid">
                <div className="pname">
                  {d.name} <span className="vbadge">{t("verified")}</span>
                  {d.urgent ? (
                    <span className="vbadge" style={{ background: "#FFF1E0", color: "#B8860B" }}>{t("urg_resp")}</span>
                  ) : (
                    <span className="vbadge" style={{ background: "var(--mist)", color: "var(--muted)" }}>{t("nonurg")}</span>
                  )}
                </div>
                <div className="pmeta">
                  {isOrgan ? <>{t("f_organ")} · <b>{d.organ}</b> · {d.group}</> : <>{t("blood_donor_lbl")} · <b>{d.group}</b></>}
                  {" "}· 📍 {d.district}
                </div>
                {/* the number shows only to someone running a campaign, and only if the donor chose to share it */}
                {myPatient && d.phone && (
                  <div className="pmeta dir-phone">
                    📞 <a href={`tel:${d.phone}`}>{d.phone}</a>
                  </div>
                )}
              </div>
              <span className={`avail ${d.available ? "" : "off"}`}>{d.available ? t("avail") : t("cooldown")}</span>
              {canAsk(d) && <AskButton donor={d} patient={myPatient} asked={askedIds.has(d.id)} />}
            </div>
          );
        })}
      </div>
    </>
  );
}