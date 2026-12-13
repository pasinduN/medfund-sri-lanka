"use client";

import { useState } from "react";
import Link from "next/link";
import { DISTRICTS } from "@/lib/constants";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canSell, usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { openState } from "@/lib/pharmacy/hours";
import { OpenBadge } from "./PharmacyPublicView";

// open pharmacies first, then by name
const byOpenThenName = (a, b) =>
  Number(Boolean(openState(b.hours)?.open)) - Number(Boolean(openState(a.hours)?.open)) || a.name.localeCompare(b.name);

// One short row per pharmacy; the full details are on the pharmacy's own page
function PharmacyRow({ pharmacy }) {
  const { t } = useLanguage();
  return (
    <li>
      <Link href={`/pharmacies/${pharmacy.id}`} className="ph-row">
        <span className="ph-row-name">
          <b>{pharmacy.name}</b>
          <span className="ph-tick" title={t("pp_verified")} aria-label={t("pp_verified")}>✓</span>
        </span>
        <span className="ph-row-meta">
          <span>📍 {pharmacy.district}</span>
          <OpenBadge hours={pharmacy.hours} short />
          <span>{pharmacy.delivery ? `🚚 ${t("ph_card_delivers")}` : `🏪 ${t("ph_card_pickup")}`}</span>
        </span>
        <span className="ph-row-go" aria-hidden="true">›</span>
      </Link>
    </li>
  );
}

export default function PharmacyList({ initialDistrict = "" }) {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const pharmacies = usePharmacies();
  const [district, setDistrict] = useState(DISTRICTS.includes(initialDistrict) ? initialDistrict : "");
  const [query, setQuery] = useState("");

  const chooseDistrict = (value) => {
    setDistrict(value);
    // keep the choice in the URL so the page can be shared or linked from other apps
    window.history.replaceState(null, "", value ? `?district=${encodeURIComponent(value)}` : window.location.pathname);
  };

  const words = query.trim().toLowerCase();
  const shown = pharmacies
    .filter((p) => canSell(p) && (!district || p.district === district) && (!words || p.name.toLowerCase().includes(words)))
    .sort(byOpenThenName);

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div>
          <h2>🏪 {t("nav_pharmacies")}</h2>
          <p className="hint">{t("ph_list_sub")}</p>
        </div>
      </div>

      <div className="ph-filters">
        <select aria-label={t("lbl_district")} value={district} onChange={(e) => chooseDistrict(e.target.value)}>
          <option value="">{t("ph_all_lanka")}</option>
          {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <input type="search" placeholder={t("ph_search_name")} aria-label={t("ph_search_name")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {!hydrated ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : shown.length === 0 ? (
        <div className="panel"><p>{t("ph_list_empty")}</p></div>
      ) : (
        <ul className="panel ph-rows">
          {shown.map((p) => <PharmacyRow key={p.id} pharmacy={p} />)}
        </ul>
      )}
    </div>
  );
}