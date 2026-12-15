"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canSell, usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { DAY_ORDER, is24h, openState, todayKey } from "@/lib/pharmacy/hours";
import { mapsDirectionsUrl, mapsViewUrl } from "@/lib/pharmacy/maps";
import PharmacyRating from "./PharmacyRating";
import PharmacyReviews from "./PharmacyReviews";

// `short` leaves out the closing time, for tight spaces like list rows
export function OpenBadge({ hours, short = false }) {
  const { t } = useLanguage();
  const state = openState(hours);
  if (!state) return null;
  if (!state.open) return <span className="ph-open closed">🔴 {t("pp_closed_now")}</span>;
  let text = t("pp_open_now");
  if (state.allDay) text = t("pp_open_24h");
  else if (!short) text += ` · ${t("pp_closes").replace("{time}", state.closes)}`;
  return <span className="ph-open">🟢 {text}</span>;
}

function HoursTable({ hours }) {
  const { t } = useLanguage();
  if (!hours) return <p>{t("pp_hours_unknown")}</p>;
  const today = todayKey();
  return (
    <table className="ph-hours-table">
      <tbody>
        {DAY_ORDER.map((day) => {
          const value = hours[day];
          const text = !value ? t("ph_closed") : is24h(value) ? t("ph_24h") : `${value.open} – ${value.close}`;
          return (
            <tr key={day} className={day === today ? "today" : ""}>
              <th scope="row">{t(`day_${day}`)}{day === today && ` · ${t("pp_today")}`}</th>
              <td>{text}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function PharmacyPublicView({ id }) {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const pharmacy = usePharmacies().find((p) => p.id === id);

  if (!hydrated) {
    return <div className="wrap ph-page"><div className="skeleton" style={{ height: 320 }} /></div>;
  }
  // pending, rejected and suspended pharmacies are hidden from customers
  if (!canSell(pharmacy)) {
    return <div className="wrap ph-page"><div className="panel"><p>{t("pp_not_found")}</p></div></div>;
  }

  const { delivery } = pharmacy;

  return (
    <div className="wrap ph-page">
      <div className="ph-public-head">
        <h2>🏪 {pharmacy.name}</h2>
        <div className="ph-public-tags">
          <span className="vbadge">✓ {t("pp_verified")}</span>
          <PharmacyRating pharmacy={pharmacy} />
          <span>📍 {pharmacy.district}</span>
          <OpenBadge hours={pharmacy.hours} />
        </div>
      </div>

      <div className="ph-grid">
        <div className="panel">
          <h3>{t("pp_contact")}</h3>
          <p className="ph-address">{pharmacy.address}</p>
          <div className="ph-actions">
            <a className="btn btn-blue" href={`tel:${pharmacy.phone}`}>{t("pp_call")} {pharmacy.phone}</a>
            <a className="btn btn-soft" href={mapsViewUrl(pharmacy)} target="_blank" rel="noopener noreferrer">{t("pp_map")}</a>
            <a className="btn btn-soft" href={mapsDirectionsUrl(pharmacy)} target="_blank" rel="noopener noreferrer">{t("pp_directions")}</a>
          </div>
          <p className="ph-delivery">
            {delivery
              ? <>🚚 {t("pp_delivery_to").replace("{districts}", delivery.districts.join(", "))} · {t("pp_courier").replace("{fee}", delivery.fee)}</>
              : <>🏪 {t("pp_pickup_only")}</>}
          </p>
          <p className="hint">{t("pp_licence").replace("{no}", pharmacy.licenceNo)}</p>
        </div>

        <div className="panel">
          <h3>{t("ph_hours")}</h3>
          <HoursTable hours={pharmacy.hours} />
        </div>
      </div>

      <div id="reviews" className="pp-reviews">
        <PharmacyReviews pharmacy={pharmacy} />
      </div>
    </div>
  );
}