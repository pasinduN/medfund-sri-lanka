"use client";

import { useState } from "react";
import Link from "next/link";
import { DISTRICTS } from "@/lib/constants";
import { normalisePhone } from "@/lib/demoAuth";
import { todayISO } from "@/lib/dates";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canEditProfile, savePharmacy, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { ALL_DAY, DAY_ORDER, DEFAULT_HOURS, is24h } from "@/lib/pharmacy/hours";
import { formatLocation, mapsViewUrl, parseLocation } from "@/lib/pharmacy/maps";

const modeOf = (day) => (!day ? "closed" : is24h(day) ? "24h" : "open");

function HoursRow({ day, value, onChange }) {
  const { t } = useLanguage();
  const mode = modeOf(value);

  const setMode = (next) => {
    if (next === "closed") onChange(null);
    else if (next === "24h") onChange(ALL_DAY);
    else onChange(DEFAULT_HOURS.mon);
  };

  return (
    <div className="ph-hours-row">
      <b>{t(`day_${day}`)}</b>
      <select aria-label={t(`day_${day}`)} value={mode} onChange={(e) => setMode(e.target.value)}>
        <option value="open">{t("ph_open")}</option>
        <option value="24h">{t("ph_24h")}</option>
        <option value="closed">{t("ph_closed")}</option>
      </select>
      {mode === "open" && (
        <span className="ph-times">
          <input type="time" aria-label={t("ph_open")} value={value.open} onChange={(e) => onChange({ ...value, open: e.target.value })} />
          –
          <input type="time" aria-label={t("ph_closed")} value={value.close} onChange={(e) => onChange({ ...value, close: e.target.value })} />
        </span>
      )}
    </div>
  );
}

function Form({ pharmacy }) {
  const { t } = useLanguage();
  const [hours, setHours] = useState(pharmacy.hours ?? DEFAULT_HOURS);
  const [locationText, setLocationText] = useState(formatLocation(pharmacy.location));
  const [delivers, setDelivers] = useState(Boolean(pharmacy.delivery));
  const [districts, setDistricts] = useState(pharmacy.delivery?.districts ?? [pharmacy.district]);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const parsed = locationText.trim() ? parseLocation(locationText) : null;

  const toggleDistrict = (d) => setDistricts((list) => (list.includes(d) ? list.filter((x) => x !== d) : [...list, d]));

  const fail = (message) => {
    setSaved(false);
    setError(message);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const address = String(form.get("address")).trim();
    const phone = normalisePhone(String(form.get("phone")));
    const fee = Number(form.get("fee"));

    if (!address) return fail(t("ph_err_required"));
    if (!/^0\d{9}$/.test(phone)) return fail(t("ph_err_phone"));
    if (parsed?.error) return fail(t(parsed.error));
    const badDay = DAY_ORDER.find((d) => hours[d] && (!hours[d].open || !hours[d].close || hours[d].open === hours[d].close));
    if (badDay) return fail(t("ph_err_hours").replace("{day}", t(`day_${badDay}`)));
    if (delivers && (districts.length === 0 || !Number.isInteger(fee) || fee < 0)) return fail(t("ph_err_delivery"));

    setError("");
    savePharmacy({
      ...pharmacy,
      address,
      phone,
      location: parsed ? { lat: parsed.lat, lng: parsed.lng } : null,
      hours,
      delivery: delivers ? { districts, fee } : null,
      profileUpdatedOn: todayISO(),
    });
    setSaved(true);
  };

  return (
    <form className="panel formgrid" onSubmit={handleSubmit} onChange={() => setSaved(false)}>
      <p className="hint full">{t("ph_name_note")}</p>

      <div className="field full">
        <label htmlFor="pp-address">{t("ph_address")}</label>
        <input id="pp-address" name="address" required defaultValue={pharmacy.address} />
      </div>
      <div className="field">
        <label htmlFor="pp-phone">{t("ph_phone")}</label>
        <input id="pp-phone" name="phone" type="tel" required defaultValue={pharmacy.phone} />
      </div>
      <div className="field">
        <label htmlFor="pp-location">{t("ph_location")}</label>
        <input id="pp-location" inputMode="decimal" placeholder="6.0535, 80.2210" value={locationText} onChange={(e) => setLocationText(e.target.value)} />
        <small className="hint">
          {t("ph_location_help")}{" "}
          {parsed && !parsed.error && (
            <a href={mapsViewUrl({ ...pharmacy, location: parsed })} target="_blank" rel="noopener noreferrer">{t("ph_location_check")}</a>
          )}
        </small>
      </div>

      <fieldset className="field full ph-fieldset">
        <legend>{t("ph_hours")}</legend>
        {DAY_ORDER.map((day) => (
          <HoursRow key={day} day={day} value={hours[day]} onChange={(value) => setHours((h) => ({ ...h, [day]: value }))} />
        ))}
      </fieldset>

      <fieldset className="field full ph-fieldset">
        <legend>{t("ph_delivery")}</legend>
        <label className="ph-check">
          <input type="checkbox" checked={delivers} onChange={(e) => setDelivers(e.target.checked)} /> {t("ph_deliver_yes")}
        </label>
        {delivers && (
          <>
            <p className="hint">{t("ph_deliver_districts")}</p>
            <div className="ph-districts">
              {DISTRICTS.map((d) => (
                <label key={d} className="ph-check">
                  <input type="checkbox" checked={districts.includes(d)} onChange={() => toggleDistrict(d)} /> {d}
                </label>
              ))}
            </div>
            <div className="field ph-fee">
              <label htmlFor="pp-fee">{t("ph_courier_fee")}</label>
              <input id="pp-fee" name="fee" type="number" min="0" step="10" defaultValue={pharmacy.delivery?.fee ?? 350} />
            </div>
          </>
        )}
        <p className="hint">{t("ph_pickup_note")}</p>
      </fieldset>

      {error && <div className="form-error full" role="alert">{error}</div>}
      {saved && (
        <div className="form-info full">
          {t("ph_saved")}{" "}
          {pharmacy.status === "verified" && <Link href={`/pharmacies/${pharmacy.id}`}>{t("ph_view_public")}</Link>}
        </div>
      )}
      <div className="field full">
        <button type="submit" className="btn btn-green btn-big">{t("ph_save")}</button>
      </div>
    </form>
  );
}

export default function PharmacyProfileEditor() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 320 }} />;
  else if (!canEditProfile(pharmacy)) body = <div className="panel"><p>{t("ph_profile_locked")}</p></div>;
  // keyed by id so a different login starts with that pharmacy's details
  else body = <Form key={pharmacy.id} pharmacy={pharmacy} />;

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div>
          <h2>🏪 {t("ph_profile_title")}</h2>
          <p className="hint">{t("ph_profile_sub")}</p>
        </div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      {body}
    </div>
  );
}