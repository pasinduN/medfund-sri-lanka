"use client";

import { useState } from "react";
import Link from "next/link";
import { DISTRICTS } from "@/lib/constants";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { getMedicine, medicineName, searchCatalog } from "@/lib/pharmacy/medicineCatalog";
import { inStockCount, offersFor } from "@/lib/pharmacy/availability";
import { openState } from "@/lib/pharmacy/hours";
import { OpenBadge } from "./PharmacyPublicView";

const PAGE_SIZE = 20;

const SORTS = {
  price: (a, b) => a.item.price - b.item.price,
  open: (a, b) => Number(Boolean(openState(b.pharmacy.hours)?.open)) - Number(Boolean(openState(a.pharmacy.hours)?.open)) || a.item.price - b.item.price,
};

// Pharmacies that confirmed their stock this week come before the ones that haven't
const trustedFirst = (sort) => (a, b) => Number(a.state === "stale") - Number(b.state === "stale") || SORTS[sort](a, b);

// Keeps the search in the URL, so it can be shared or opened from another app:
// /medicines?q=panadol&district=Galle or /medicines?m=m01&district=Galle
function syncUrl({ q, m, district }) {
  const params = new URLSearchParams();
  if (m) params.set("m", m);
  else if (q) params.set("q", q);
  if (district) params.set("district", district);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

function CategoryNote({ category }) {
  const { t } = useLanguage();
  if (category === "rx") return <p className="ms-note rx">📄 {t("ms_rx_note")}</p>;
  if (category === "controlled") return <p className="ms-note controlled">🔴 {t("ms_controlled_note")}</p>;
  return null;
}

function OfferRow({ offer, medicine }) {
  const { t } = useLanguage();
  const { pharmacy, item, state, days } = offer;
  return (
    <li className="ms-offer">
      <div className="ms-offer-main">
        <Link href={`/pharmacies/${pharmacy.id}`} className="ms-pharmacy">
          <b>{pharmacy.name}</b>
          <span className="ph-tick" aria-label={t("pp_verified")} title={t("pp_verified")}>✓</span>
        </Link>
        <span className="ph-row-meta">
          <span>📍 {pharmacy.district}</span>
          <OpenBadge hours={pharmacy.hours} short />
          <span>{pharmacy.delivery ? `🚚 ${t("ph_card_delivers")}` : `🏪 ${t("ph_card_pickup")}`}</span>
        </span>
        {state === "stale" && <span className="ms-stale">⚠ {t("ms_stale").replace("{n}", days)}</span>}
      </div>
      <div className="ms-offer-side">
        <b className="ms-price">Rs {item.price.toLocaleString("en-LK")}</b>
        <small>{medicine.pack}</small>
        <a className="btn btn-soft ms-call" href={`tel:${pharmacy.phone}`}>{t("ms_call")}</a>
      </div>
    </li>
  );
}

function OfferList({ title, offers, medicine }) {
  const [shown, setShown] = useState(PAGE_SIZE);
  const { t } = useLanguage();
  if (offers.length === 0) return null;
  return (
    <section className="ms-group">
      {title && <h3>{title}</h3>}
      <ul className="panel ms-offers">
        {offers.slice(0, shown).map((o) => <OfferRow key={o.pharmacy.id} offer={o} medicine={medicine} />)}
      </ul>
      {offers.length > shown && (
        <button className="btn btn-soft ms-more" onClick={() => setShown((n) => n + PAGE_SIZE)}>
          {t("ms_show_more")} ({offers.length - shown})
        </button>
      )}
    </section>
  );
}

function MedicineResults({ medicine, district, pharmacies, allStock }) {
  const { t } = useLanguage();
  const [sort, setSort] = useState("price");

  const offers = offersFor(medicine.id, pharmacies, allStock);
  const available = offers.filter((o) => o.item.inStock).sort(trustedFirst(sort));
  const outCount = offers.length - available.length;

  // With a district chosen: pharmacies in it first, then ones elsewhere that deliver there
  const local = district ? available.filter((o) => o.pharmacy.district === district) : available;
  const delivering = district
    ? available.filter((o) => o.pharmacy.district !== district && o.pharmacy.delivery?.districts.includes(district))
    : [];
  const nothing = local.length === 0 && delivering.length === 0;

  return (
    <>
      <div className="panel ms-medicine">
        <div>
          <h3>💊 {medicineName(medicine)} <span className={`st-cat ${medicine.category}`}>{t(`med_cat_${medicine.category}`)}</span></h3>
          <p className="hint">{medicine.generic} · {t(`med_form_${medicine.form}`)} · {medicine.pack}</p>
          <CategoryNote category={medicine.category} />
        </div>
        {!nothing && (
          <select aria-label={t("ms_sort")} value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="price">{t("ms_sort_price")}</option>
            <option value="open">{t("ms_sort_open")}</option>
          </select>
        )}
      </div>

      {nothing ? (
        <div className="panel"><p>{district ? t("ms_none_here").replace("{district}", district) : t("ms_none")}</p></div>
      ) : (
        <>
          <OfferList key={`l-${sort}-${district}`} title={district ? t("ms_in_district").replace("{district}", district) : ""} offers={local} medicine={medicine} />
          <OfferList key={`d-${sort}-${district}`} title={t("ms_deliver_from").replace("{district}", district)} offers={delivering} medicine={medicine} />
        </>
      )}
      {outCount > 0 && <p className="hint ms-out">{t("ms_out_more").replace("{n}", outCount)}</p>}
    </>
  );
}

export default function MedicineSearch({ initialQuery = "", initialMedicine = "", initialDistrict = "" }) {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const pharmacies = usePharmacies();
  const allStock = useAllStock();

  const [query, setQuery] = useState(initialQuery);
  const [medicine, setMedicine] = useState(() => getMedicine(initialMedicine));
  const [district, setDistrict] = useState(DISTRICTS.includes(initialDistrict) ? initialDistrict : "");

  const changeQuery = (value) => {
    setQuery(value);
    syncUrl({ q: value.trim(), district });
  };
  const choose = (m) => {
    setMedicine(m);
    syncUrl({ m: m?.id, q: query.trim(), district });
  };
  const changeDistrict = (value) => {
    setDistrict(value);
    syncUrl({ m: medicine?.id, q: query.trim(), district: value });
  };

  const matches = searchCatalog(query);

  let body;
  if (!hydrated) {
    body = <div className="skeleton" style={{ height: 220 }} />;
  } else if (medicine) {
    body = (
      <>
        <button className="linkbtn ms-back" onClick={() => choose(null)}>{t("ms_back")}</button>
        <MedicineResults medicine={medicine} district={district} pharmacies={pharmacies} allStock={allStock} />
      </>
    );
  } else if (!query.trim()) {
    body = <p className="hint">{t("ms_type_hint")}</p>;
  } else if (matches.length === 0) {
    body = <div className="panel"><p>{t("ms_no_match")}</p></div>;
  } else {
    body = (
      <ul className="panel ph-rows">
        {matches.map((m) => {
          const count = inStockCount(m.id, pharmacies, allStock, district);
          return (
            <li key={m.id}>
              <button className="ph-row ms-pick" onClick={() => choose(m)}>
                <span className="ph-row-name">
                  <b>{medicineName(m)}</b>
                  <span className={`st-cat ${m.category}`}>{t(`med_cat_${m.category}`)}</span>
                </span>
                <span className="ph-row-meta">
                  <span>{m.generic} · {m.pack}</span>
                  <span className={count ? "ms-count" : "ms-count none"}>
                    {count ? t("ms_available_n").replace("{n}", count) : t("ms_available_none")}
                  </span>
                </span>
                <span className="ph-row-go" aria-hidden="true">›</span>
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div>
          <h2>💊 {t("ms_title")}</h2>
          <p className="hint">{t("ms_sub")}</p>
        </div>
      </div>

      <div className="ph-filters">
        <select aria-label={t("lbl_district")} value={district} onChange={(e) => changeDistrict(e.target.value)}>
          <option value="">{t("ph_all_lanka")}</option>
          {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
        {!medicine && (
          <input
            type="search"
            autoFocus
            placeholder={t("ms_search_ph")}
            aria-label={t("ms_search_ph")}
            value={query}
            onChange={(e) => changeQuery(e.target.value)}
          />
        )}
      </div>

      {body}
    </div>
  );
}