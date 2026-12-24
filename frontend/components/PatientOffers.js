"use client";

import { useLanguage } from "./LanguageProvider";
import { useOffers, updateOffer } from "@/lib/offerStore";
import { useMyPatientId } from "@/lib/ownership";
import { formatDate } from "@/lib/dates";

// On the patient's profile: who offered blood, and which donors the family asked.
// Organ offers are only counted here — the MedFund team handles them with the hospital.
export default function PatientOffers() {
  const { t, lang } = useLanguage();
  const patientId = useMyPatientId();
  const offers = useOffers().filter((o) => o.patientId === patientId);
  if (!patientId) return null;

  const blood = offers.filter((o) => o.direction === "to_patient" && o.kind === "blood");
  const organ = offers.filter((o) => o.direction === "to_patient" && o.kind === "organ");
  const asked = offers.filter((o) => o.direction === "to_donor");

  return (
    <div className="panel offers-panel" data-focus="offers">
      <h3>🙋 {t("offers_h")}</h3>
      <p className="muted-sm">{t("offers_p")}</p>

      {blood.length === 0 && organ.length === 0 && <p className="muted-sm offers-none">{t("offers_none")}</p>}

      <ul className="offers">
        {blood.map((o) => (
          <li key={o.id} className={`offer ${o.status}`} data-focus={`offer-${o.id}`}>
            <span className="bgroup small">{o.donor.bloodGroup}</span>
            <div>
              <b>
                {o.donor.name}
                {o.donor.guest && <span className="role-tag">{t("offer_guest")}</span>}
              </b>
              <small>📍 {o.donor.district} · {formatDate(o.date.slice(0, 10), lang)}</small>
              {o.donor.showPhone ? (
                <small className="offer-phone">📞 {o.donor.phone}</small>
              ) : (
                <small>🔒 {t("offer_phone_hidden")}</small>
              )}
            </div>
            <div className="offer-acts">
              {o.donor.showPhone && <a className="btn btn-green" href={`tel:${o.donor.phone}`}>{t("pp_call")}</a>}
              {o.status === "new" ? (
                <button className="btn btn-ghost" onClick={() => updateOffer(o.id, { status: "contacted" })}>✓ {t("offer_mark_contacted")}</button>
              ) : (
                <span className="status-pill">✓ {t("offer_contacted")}</span>
              )}
            </div>
          </li>
        ))}
      </ul>

      {organ.length > 0 && (
        <p className="form-info offers-organ">🫀 {t("offers_organ_count").replace("{n}", organ.length)}</p>
      )}

      {asked.length > 0 && (
        <>
          <h4 className="offers-sub">{t("offers_asked_h")}</h4>
          <ul className="offers">
            {asked.map((o) => (
              <li key={o.id} className="offer">
                <span className="bgroup small">{o.kind === "organ" ? "🫀" : o.donor.bloodGroup}</span>
                <div>
                  <b>{o.donor.name}</b>
                  <small>📍 {o.donor.district} · {formatDate(o.date.slice(0, 10), lang)}</small>
                </div>
                <span className="status-pill paused">{t(o.kind === "organ" ? "offer_via_team" : "offer_asked")}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
