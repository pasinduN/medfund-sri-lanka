"use client";

import { useState } from "react";
import { DISTRICTS } from "@/lib/constants";
import { normalisePhone } from "@/lib/demoAuth";
import { todayISO } from "@/lib/dates";
import { notifyAdmins } from "@/lib/notificationStore";
import { allPharmacies, savePharmacy } from "@/lib/pharmacy/pharmacyStore";
import { useLanguage } from "@/components/LanguageProvider";

const FIELDS = [
  { name: "name", label: "ph_name" },
  { name: "licenceNo", label: "ph_licence" },
  { name: "pharmacistName", label: "ph_pharmacist" },
  { name: "pharmacistRegNo", label: "ph_pharmacist_reg" },
  { name: "address", label: "ph_address", full: true },
  { name: "phone", label: "ph_phone", type: "tel", placeholder: "0XX XXX XXXX" },
];

// `existing` is set when a rejected pharmacy fixes its details and sends them again
export default function PharmacyRegisterForm({ user, existing }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const values = Object.fromEntries(FIELDS.map((f) => [f.name, String(form.get(f.name) ?? "").trim()]));

    if (FIELDS.some((f) => !values[f.name])) {
      setError(t("ph_err_required"));
      return;
    }
    const phone = normalisePhone(values.phone);
    if (!/^0\d{9}$/.test(phone)) {
      setError(t("ph_err_phone"));
      return;
    }
    const licenceNo = values.licenceNo.toUpperCase();
    if (allPharmacies().some((p) => p.licenceNo.toUpperCase() === licenceNo && p.id !== existing?.id)) {
      setError(t("ph_err_licence_taken"));
      return;
    }

    setError("");
    const id = existing?.id ?? `ph${Date.now()}`;
    savePharmacy({
      ...existing,
      ...values,
      licenceNo,
      phone,
      district: form.get("district"),
      id,
      accountId: user.id,
      status: "pending",
      reason: "",
      submittedOn: todayISO(),
      reviewedOn: null,
    });
    notifyAdmins("new_pharmacy", { name: values.name, id });
  };

  return (
    <div className="panel">
      <h3>{t(existing ? "ph_resend_title" : "ph_reg_title")}</h3>
      <p>{t("ph_reg_sub")}</p>
      <form className="formgrid" onSubmit={handleSubmit}>
        {FIELDS.map((f) => (
          <div key={f.name} className={f.full ? "field full" : "field"}>
            <label htmlFor={`ph-${f.name}`}>{t(f.label)}</label>
            <input
              id={`ph-${f.name}`}
              name={f.name}
              type={f.type ?? "text"}
              required
              placeholder={f.placeholder}
              defaultValue={existing?.[f.name] ?? (f.name === "name" ? user.name : "")}
            />
          </div>
        ))}
        <div className="field">
          <label htmlFor="ph-district">{t("lbl_district")}</label>
          <select id="ph-district" name="district" defaultValue={existing?.district ?? "Colombo"}>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <p className="hint full">{t("ph_licence_photo_note")}</p>
        {error && <div className="form-error full" role="alert">{error}</div>}
        <div className="field full">
          <button type="submit" className="btn btn-green btn-big">{t("ph_submit")}</button>
        </div>
      </form>
    </div>
  );
}