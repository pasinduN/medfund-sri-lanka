"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "./LanguageProvider";
import { useAuth } from "./AuthProvider";
import Link from "next/link";
import AskDonorDialog from "./AskDonorDialog";
import { useOffers } from "@/lib/offerStore";
import { useMyPatientId } from "@/lib/ownership";
import { useListedDonors } from "@/lib/donorStore";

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

// Any logged-in user can ask a donor for help; visitors are asked to log in first
function AskButton({ donor, myPatient, asked }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const isOrgan = donor.type === "Organ pledge";

  if (!user) {
    return <Link className="btn btn-soft dir-ask" href="/login">🔐 {t("ask_login")}</Link>;
  }
  return (
    <>
      <button className="btn btn-blue dir-ask" disabled={asked} onClick={() => setOpen(true)}>
        {asked ? `✓ ${t("dir_asked")}` : `🙋 ${t(isOrgan ? "dir_ask_team" : "dir_ask")}`}
      </button>
      {open && <AskDonorDialog donor={donor} myPatient={myPatient} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />}
    </>
  );
}

export default function DonorDirectory({ donors, patients = [] }) {
  const searchParams = useSearchParams();
  const { t } = useLanguage();
  const { user } = useAuth();
  const myPatientId = useMyPatientId();
  const myPatient = patients.find((p) => p.id === myPatientId);
  // donors this user has already asked
  const askedIds = new Set(
    useOffers()
      .filter((o) => o.direction === "to_donor" && o.family?.userId === user?.id)
      .map((o) => o.donor.directoryId),
  );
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

      <p className={user ? "form-info dir-note" : "muted-sm dir-note"}>🙋 {t(user ? "dir_anyone" : "dir_login_ask")}</p>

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
                {/* the number shows only to someone who has asked this donor, and only if the donor chose to share it */}
                {askedIds.has(d.id) && d.phone && (
                  <div className="pmeta dir-phone">
                    📞 <a href={`tel:${d.phone}`}>{d.phone}</a>
                  </div>
                )}
              </div>
              <span className={`avail ${d.available ? "" : "off"}`}>{d.available ? t("avail") : t("cooldown")}</span>
              <AskButton donor={d} myPatient={myPatient} asked={askedIds.has(d.id)} />
            </div>
          );
        })}
      </div>
    </>
  );
}