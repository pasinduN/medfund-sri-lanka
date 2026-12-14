"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { medicineName } from "@/lib/pharmacy/medicineCatalog";
import { groupByDistance, offersFor } from "@/lib/pharmacy/availability";
import { mapsDirectionsUrl, mapsViewUrl } from "@/lib/pharmacy/maps";
import MedicineImage from "./MedicineImage";
import PharmacyRating from "./PharmacyRating";
import { OpenBadge } from "./PharmacyPublicView";

const OTHERS_SHOWN = 5;

function CategoryNote({ category }) {
  const { t } = useLanguage();
  if (category === "rx") return <p className="ms-note rx">📄 {t("ms_rx_note")}</p>;
  if (category === "controlled") return <p className="ms-note controlled">🔴 {t("ms_controlled_note")}</p>;
  return null;
}

export default function OfferDetail({ medicineId, pharmacyId }) {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const pharmacies = usePharmacies();
  const allStock = useAllStock();

  if (!hydrated) {
    return <div className="wrap ph-page"><div className="skeleton" style={{ height: 360 }} /></div>;
  }

  const offers = offersFor(medicineId, pharmacies, allStock);
  const offer = offers.find((o) => o.pharmacy.id === pharmacyId);
  if (!offer) {
    return (
      <div className="wrap ph-page">
        <div className="panel">
          <p>{t("od_not_found")}</p>
          <Link className="btn btn-blue" href="/medicines">{t("ms_title")}</Link>
        </div>
      </div>
    );
  }

  const { medicine, pharmacy, item, state, days } = offer;
  // other pharmacies with it in stock, nearest to this one first
  const others = groupByDistance(
    offers.filter((o) => o.item.inStock && o.pharmacy.id !== pharmacy.id),
    pharmacy.district,
  )
    .flatMap((g) => g.offers)
    .slice(0, OTHERS_SHOWN);

  return (
    <div className="wrap ph-page">
      <Link className="linkbtn od-back" href="/medicines">{t("ms_back")}</Link>

      <div className="panel od-product">
        <MedicineImage medicine={medicine} image={item.image} size={240} />
        <div className="od-info">
          <h2>{medicineName(medicine)}</h2>
          <p className="hint">{medicine.generic} · {t(`med_form_${medicine.form}`)} · {medicine.pack}</p>
          <p className="od-price">Rs {item.price.toLocaleString("en-LK")}</p>
          <p className={item.inStock ? "od-stock in" : "od-stock out"}>
            {item.inStock ? `🟢 ${t("st_in")}` : `🔴 ${t("st_out")}`}
          </p>
          {state === "stale" && <p className="ms-stale">⚠ {t("ms_stale").replace("{n}", days)}</p>}
          <CategoryNote category={medicine.category} />
          <div className="ph-actions">
            {medicine.category !== "controlled" && (
              <button className="btn btn-green" disabled title={t("od_order_soon")}>🛒 {t("od_order")}</button>
            )}
            <a className="btn btn-blue" href={`tel:${pharmacy.phone}`}>{t("pp_call")}</a>
          </div>
          {medicine.category !== "controlled" && <p className="hint">{t("od_order_soon")}</p>}
        </div>
      </div>

      <div className="ph-grid od-below">
        <div className="panel">
          <h3>🏪 {t("od_sold_by")}</h3>
          <Link href={`/pharmacies/${pharmacy.id}`} className="od-shop">
            <b>{pharmacy.name}</b>
            <span className="ph-tick" aria-label={t("pp_verified")}>✓</span>
          </Link>
          <div className="ph-public-tags">
            <PharmacyRating pharmacy={pharmacy} />
            <span>📍 {pharmacy.district}</span>
            <OpenBadge hours={pharmacy.hours} />
          </div>
          <p className="ph-address">{pharmacy.address}</p>
          <p className="ph-delivery">
            {pharmacy.delivery
              ? <>🚚 {t("pp_delivery_to").replace("{districts}", pharmacy.delivery.districts.join(", "))} · {t("pp_courier").replace("{fee}", pharmacy.delivery.fee)}</>
              : <>🏪 {t("pp_pickup_only")}</>}
          </p>
          <div className="ph-actions">
            <a className="btn btn-soft" href={mapsViewUrl(pharmacy)} target="_blank" rel="noopener noreferrer">{t("pp_map")}</a>
            <a className="btn btn-soft" href={mapsDirectionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer">{t("pp_directions")}</a>
            <Link className="btn btn-soft" href={`/pharmacies/${pharmacy.id}`}>{t("od_view_pharmacy")}</Link>
          </div>
        </div>

        <div className="panel">
          <h3>⭐ {t("od_reviews")}</h3>
          <p className="hint">{t("od_reviews_soon")}</p>
        </div>
      </div>

      {others.length > 0 && (
        <section className="med-group">
          <h3>{t("od_others")}</h3>
          <ul className="panel ph-rows">
            {others.map((o) => (
              <li key={o.pharmacy.id}>
                <Link href={`/medicines/${medicine.id}/${o.pharmacy.id}`} className="ph-row">
                  <span className="ph-row-name"><b>{o.pharmacy.name}</b></span>
                  <span className="ph-row-meta">
                    <span>📍 {o.pharmacy.district}</span>
                    <b>Rs {o.item.price.toLocaleString("en-LK")}</b>
                  </span>
                  <span className="ph-row-go" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}