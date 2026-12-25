"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { BLOOD_GROUPS, DISTRICTS } from "@/lib/constants";
import { isMobileNumber, normalisePhone } from "@/lib/demoAuth";
import { useDonorRecord } from "@/lib/donorStore";
import { addOffer } from "@/lib/offerStore";
import { ownerOfPatient } from "@/lib/ownership";
import { notify, notifyAdmins } from "@/lib/notificationStore";
import { patientNeeds } from "@/lib/needs";

// "I can give blood / an organ" for one patient.
// Blood: the family sees the donor's details and calls them.
// Organ: goes to the MedFund team, who pass it to the hospital — the family never sees the donor's number.
export default function OfferHelpModal({ patient, kind, onClose }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [donor] = useDonorRecord(user?.id);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const needs = patientNeeds(patient);
  const isBlood = kind === "blood";
  // a registered, active donor doesn't need to type anything again
  const known = donor && donor.status === "active" && donor.bloodGroup ? donor : null;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const phone = known ? user.phone : normalisePhone(form.get("phone") ?? "");
    const name = known ? user.name : (form.get("name") ?? "").trim();
    if (!name) return setError(t("offer_err_name"));
    if (!isMobileNumber(phone)) return setError(t("offer_err_phone"));

    const offer = addOffer({
      direction: "to_patient",
      kind,
      patientId: patient.id,
      patientName: patient.name,
      organType: isBlood ? undefined : needs.organType,
      donor: {
        userId: user?.id ?? null,
        guest: !user,
        name,
        phone,
        district: known ? known.district : form.get("district"),
        bloodGroup: known ? known.bloodGroup : form.get("bloodGroup"),
        // a visitor without an account agrees to share the number; a registered donor chooses
        showPhone: known ? form.get("showPhone") === "on" : true,
      },
    });

    const owner = ownerOfPatient(patient.id);
    if (isBlood) {
      if (owner) notify(owner.id, "blood_offer", { name, group: offer.donor.bloodGroup, id: offer.id });
    } else {
      notifyAdmins("organ_offer", { name, organ: needs.organType, patient: patient.name, id: offer.id });
      if (owner) notify(owner.id, "organ_offer_patient", { organ: needs.organType });
    }
    setSent(true);
  };

  return (
    <div className="overlay on" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal offer-modal" role="dialog" aria-modal="true" aria-labelledby="offer-title">
        {sent ? (
          <div className="success">
            <div className="ring">✓</div>
            <h3>{t("offer_thanks_h")}</h3>
            <p>{t(isBlood ? "offer_thanks_blood" : "offer_thanks_organ").replace("{name}", patient.name)}</p>
            <button className="btn btn-blue" onClick={onClose}>{t("back_campaign")}</button>
          </div>
        ) : (
          <form onSubmit={submit} className="offer-form">
            <h3 id="offer-title">{isBlood ? `🩸 ${t("offer_blood_h")}` : `🫀 ${t("offer_organ_h")}`}</h3>
            <p className="to">
              {t("offer_for").replace("{name}", patient.name)}
              {isBlood ? needs.bloodGroup && <> · <b>{needs.bloodGroup}</b></> : <> · <b>{needs.organType}</b></>}
            </p>

            {known ? (
              <>
                <div className="offer-me">
                  <b>{user.name}</b>
                  <span>🩸 {known.bloodGroup} · 📍 {known.district} · 📞 {user.phone}</span>
                </div>
                {isBlood && (
                  <label className="anon">
                    <input type="checkbox" name="showPhone" defaultChecked={known.showPhone ?? false} /> {t("offer_show_phone")}
                  </label>
                )}
              </>
            ) : (
              <div className="formgrid offer-fields">
                <div className="field full">
                  <label>{t("full_name")}</label>
                  <input name="name" defaultValue={user?.name} required placeholder={t("name_ph")} />
                </div>
                <div className="field">
                  <label>{t("lbl_district")}</label>
                  <select name="district" defaultValue="Colombo">
                    {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>{t("lbl_blood_group")}</label>
                  <select name="bloodGroup" defaultValue={isBlood && needs.bloodGroup ? needs.bloodGroup : BLOOD_GROUPS[0]}>
                    {BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field full">
                  <label>{t("offer_phone")}</label>
                  <input name="phone" type="tel" inputMode="tel" defaultValue={user?.phone} required placeholder="07X XXX XXXX" />
                </div>
                <label className="anon offer-consent">
                  <input type="checkbox" required /> {t(isBlood ? "offer_consent_blood" : "offer_consent_organ")}
                </label>
              </div>
            )}

            {!isBlood && <p className="need-legal offer-legal">⚖️ {t("need_organ_legal")}</p>}
            {error && <p className="form-error">{error}</p>}
            <button className="btn btn-green btn-big" type="submit">{t(isBlood ? "offer_send_blood" : "offer_send_organ")}</button>
            <button className="btn btn-ghost offer-cancel" type="button" onClick={onClose}>{t("cancel")}</button>
          </form>
        )}
      </div>
    </div>
  );
}
