"use client";

import { useEffect, useState } from "react";
import { DISTRICTS } from "@/lib/constants";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { todayISO } from "@/lib/dates";
import { allOffers, groupByDistance, keepOrder, mixForToday, searchOffers, trustedThenCheapest } from "@/lib/pharmacy/availability";
import MedicineCard from "./MedicineCard";

const PAGE_SIZE = 20;

// Keeps the search in the URL, so it can be shared or opened from another app:
// /medicines?q=panadol&district=Galle
function syncUrl(q, district) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (district) params.set("district", district);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

function Results({ query, district, pharmacies, allStock }) {
  const { t } = useLanguage();
  const [shown, setShown] = useState(PAGE_SIZE);

  // Before a search, show everything in stock in a daily mix; after, the best matches first
  const searching = Boolean(query.trim());
  const offers = searching ? searchOffers(query, pharmacies, allStock) : mixForToday(allOffers(pharmacies, allStock), todayISO());
  if (offers.length === 0) return <div className="panel"><p>{t(searching ? "ms_none_found" : "ms_none_yet")}</p></div>;

  // One list, nearest first: the chosen district, then the others by distance
  const ordered = groupByDistance(offers, district, searching ? trustedThenCheapest : keepOrder).flatMap((g) =>
    g.offers.map((offer) => ({ ...offer, km: g.km })),
  );
  const visible = ordered.slice(0, shown);
  const sections = district
    ? [
        { key: "here", title: t("ms_in_district").replace("{district}", district), offers: visible.filter((o) => o.km === 0) },
        { key: "near", title: t("ms_other_districts"), offers: visible.filter((o) => o.km !== 0) },
      ]
    : [{ key: "all", title: searching ? "" : t("ms_browse_title"), offers: visible }];

  return (
    <>
      {searching && <p className="hint">{t("ms_found").replace("{n}", offers.length)}</p>}
      {sections
        .filter((s) => s.offers.length > 0)
        .map((s) => (
          <section key={s.key} className="med-group">
            {s.title && <h3>{s.title}</h3>}
            <div className="med-grid">
              {s.offers.map((o) => <MedicineCard key={`${o.medicine.id}-${o.pharmacy.id}`} offer={o} km={o.km} />)}
            </div>
          </section>
        ))}
      {offers.length > shown && (
        <button className="btn btn-soft med-more" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          {t("ms_show_more")} ({offers.length - shown})
        </button>
      )}
    </>
  );
}

export default function MedicineSearch({ initialQuery = "", initialDistrict = "" }) {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const pharmacies = usePharmacies();
  const allStock = useAllStock();
  const [query, setQuery] = useState(initialQuery);
  const [district, setDistrict] = useState(DISTRICTS.includes(initialDistrict) ? initialDistrict : "");

  const changeQuery = (value) => {
    setQuery(value);
    syncUrl(value.trim(), district);
  };
  const changeDistrict = (value) => {
    setDistrict(value);
    syncUrl(query.trim(), value);
  };

  // The search bar sticks to the top while scrolling. If the site header also sticks,
  // the bar sits just under it, so this measures the header's height.
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const update = () => {
      const { position } = getComputedStyle(header);
      const stuck = position === "sticky" || position === "fixed";
      document.documentElement.style.setProperty("--sticky-top", stuck ? `${header.offsetHeight}px` : "0px");
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 220 }} />;
  // keyed so "show more" starts again for every new search
  else body = <Results key={`${query}|${district}`} query={query} district={district} pharmacies={pharmacies} allStock={allStock} />;

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div>
          <h2>💊 {t("ms_title")}</h2>
          <p className="hint">{t("ms_sub")}</p>
        </div>
      </div>

      <div className="ph-filters ms-filters">
        <select aria-label={t("lbl_district")} value={district} onChange={(e) => changeDistrict(e.target.value)}>
          <option value="">{t("ph_all_lanka")}</option>
          {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        <input
          type="search"
          autoFocus
          placeholder={t("ms_search_ph")}
          aria-label={t("ms_search_ph")}
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
        />
      </div>

      {body}
    </div>
  );
}