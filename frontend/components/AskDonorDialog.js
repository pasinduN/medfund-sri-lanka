"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import { useAuth } from "./AuthProvider";
import { allAccounts, isMobileNumber, normalisePhone } from "@/lib/demoAuth";
import { addOffer } from "@/lib/offerStore";
import { notify, notifyAdmins } from "@/lib/notificationStore";

// Anyone with an account can ask a donor for help — for their own campaign's patient,
// or for someone else who needs blood (a neighbour, a friend's mother…).
// Blood: the donor gets a notification with the asker's number and calls them.
// Organ pledge: the request goes to the MedFund team, who work with the hospital.
export default function AskDonorDialog({ donor, myPatient, onDone, onCancel }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isOrgan = donor.type === "Organ pledge";
  const [forWhom, setForWhom] = useState(myPatient ? "mine" : "other");
  const [error, setError] = useState("");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const submit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const mine = forWhom === "mine";
    const patientName = mine ? myPatient.name : (form.get("patient") ?? "").trim();
    const hospital = mine ? myPatient.hospital : (form.get("hospital") ?? "").trim();
    const phone = normalisePhone(form.get("phone") ?? "");
    const urgent = mine ? Boolean(myPatient.urgent) : form.get("urgent") === "on";
    if (!patientName) return setError(t("ask_err_patient"));
    if (!hospital) return setError(t("ask_err_hospital"));
    if (!isMobileNumber(phone)) return setError(t("offer_err_phone"));

    const offer = addOffer({
      direction: "to_donor",
      kind: isOrgan ? "organ" : "blood",
      patientId: mine ? myPatient.id : null,
      patientName,
      hospital,
      organType: isOrgan ? donor.organ : undefined,
      urgent,
      note: (form.get("note") ?? "").trim(),
      family: { userId: user.id, name: user.name, phone },
      donor: { directoryId: donor.id, userId: donor.userId ?? null, name: donor.name, district: donor.district, bloodGroup: donor.group },
    });

    if (isOrgan) {
      notifyAdmins("organ_offer", { name: donor.name, organ: donor.organ, patient: patientName, id: offer.id });
    } else {
      // registered donors carry their account; sample donors only if their demo account is on this browser
      const account = allAccounts().find((a) => a.id === donor.userId || (donor.sampleId ?? donor.id) === a.donorId);
      const params = { name: user.name, patient: patientName, hospital, group: donor.group, phone, patientId: offer.patientId };
      if (account) notify(account.id, urgent ? "help_ask_urgent" : "help_ask", params);
    }
    onDone();
  };

  return (
    <div className="overlay on" onClick={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal ask-modal" role="dialog" aria-modal="true" aria-labelledby="ask-title" onSubmit={submit}>
        <h3 id="ask-title">🙋 {t(isOrgan ? "dir_ask_team" : "ask_h").replace("{name}", donor.name)}</h3>
        <p className="to">
          {isOrgan ? t("ask_p_organ") : t("ask_p").replace("{name}", donor.name).replace("{group}", donor.group)}
        </p>

        {myPatient && (
          <div className="urgopt" role="radiogroup">
            <label>
              <input type="radio" name="forWhom" checked={forWhom === "mine"} onChange={() => setForWhom("mine")} />
              {t("ask_for_mine").replace("{name}", myPatient.name)}
            </label>
            <label>
              <input type="radio" name="forWhom" checked={forWhom === "other"} onChange={() => setForWhom("other")} />
              {t("ask_for_other")}
            </label>
          </div>
        )}

        <div className="formgrid ask-fields">
          {forWhom === "other" && (
            <>
              <div className="field full">
                <label htmlFor="ask-patient">{t("ask_patient")}</label>
                <input id="ask-patient" name="patient" required placeholder={t("name_ph")} />
              </div>
              <div className="field full">
                <label htmlFor="ask-hospital">{t("ask_hospital")}</label>
                <input id="ask-hospital" name="hospital" required placeholder={t("ask_hospital_ph")} />
              </div>
              <label className="anon offer-consent">
                <input type="checkbox" name="urgent" /> ⚡ {t("ask_urgent")}
              </label>
            </>
          )}
          <div className="field full">
            <label htmlFor="ask-phone">{t("ask_phone")}</label>
            <input id="ask-phone" name="phone" type="tel" inputMode="tel" defaultValue={user?.phone} required placeholder="07X XXX XXXX" />
          </div>
          <div className="field full">
            <label htmlFor="ask-note">{t("pay_note")}</label>
            <textarea id="ask-note" name="note" rows={2} placeholder={t("ask_note_ph")} />
          </div>
        </div>

        {error && <p className="form-error">{error}</p>}
        <div className="dialog-actions" style={{ marginTop: 14 }}>
          <button type="submit" className="btn btn-blue">{t("ask_send")}</button>
          <button type="button" className="btn btn-soft" onClick={onCancel}>{t("cancel")}</button>
        </div>
      </form>
    </div>
  );
}
