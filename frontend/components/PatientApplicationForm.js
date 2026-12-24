"use client";

import { useState } from "react";
import Link from "next/link";
import PhotoUploader from "./PhotoUploader";
import { PHOTO_SIZES, shrinkPhoto } from "@/lib/pharmacy/photo";
import { BLOOD_GROUPS, DISTRICTS, ORGANS } from "@/lib/constants";
import { noNeeds } from "@/lib/needs";
import { useLanguage } from "./LanguageProvider";
import { useAuth } from "./AuthProvider";
import { emptyCampaignRecord, useCampaignRecord } from "@/lib/campaignStore";
import { todayISO } from "@/lib/dates";
import { notifyAdmins } from "@/lib/notificationStore";

const DOCUMENTS = [
  { name: "medicalReports", label: "ap_doc_reports" },
  { name: "hospitalBills", label: "ap_doc_bills" },
  { name: "doctorLetter", label: "doc_letter" },
  { name: "costEstimate", label: "ap_doc_estimate" },
  { name: "gnCertificate", label: "doc_gn" },
];

// "Any — after life" is a donor's pledge, not something a patient asks for
const PATIENT_ORGANS = ORGANS.filter((o) => !o.startsWith("Any"));

// Money, blood, an organ — or more than one, since someone waiting for a kidney often needs money too
function NeedPicker({ needs, onChange }) {
  const { t } = useLanguage();
  const set = (change) => onChange({ ...needs, ...change });
  return (
    <fieldset className="need-pick">
      <legend>{t("need_h")}</legend>
      <p className="hint">{t("need_hint")}</p>
      <label className={`need-opt${needs.money ? " on" : ""}`}>
        <input type="checkbox" checked={needs.money} onChange={(e) => set({ money: e.target.checked })} />
        <span>💰 <b>{t("need_money")}</b><small>{t("need_money_desc")}</small></span>
      </label>
      <label className={`need-opt${needs.blood ? " on" : ""}`}>
        <input type="checkbox" checked={needs.blood} onChange={(e) => set({ blood: e.target.checked, bloodGroup: needs.bloodGroup || BLOOD_GROUPS[0] })} />
        <span>🩸 <b>{t("need_blood")}</b><small>{t("need_blood_desc")}</small></span>
      </label>
      {needs.blood && (
        <div className="field need-more">
          <label>{t("lbl_blood_group")}</label>
          <select value={needs.bloodGroup} onChange={(e) => set({ bloodGroup: e.target.value })}>
            {BLOOD_GROUPS.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      )}
      <label className={`need-opt${needs.organ ? " on" : ""}`}>
        <input type="checkbox" checked={needs.organ} onChange={(e) => set({ organ: e.target.checked, organType: needs.organType || PATIENT_ORGANS[0] })} />
        <span>🫀 <b>{t("need_organ")}</b><small>{t("need_organ_desc")}</small></span>
      </label>
      {needs.organ && (
        <>
          <div className="field need-more">
            <label>{t("organ_tissue")}</label>
            <select value={needs.organType} onChange={(e) => set({ organType: e.target.value })}>
              {PATIENT_ORGANS.map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
          <p className="need-legal">⚖️ {t("need_organ_legal")}</p>
        </>
      )}
    </fieldset>
  );
}

const NEXT_STEPS = [
  { title: "ap_s1_t", text: "ap_s1", color: "var(--green)", ring: "var(--green-soft)" },
  { title: "ap_s2_t", text: "ap_s2", color: "#B8860B", ring: "#FFF1E0" },
  { title: "step_admin", text: "ap_s3", color: "var(--mist)", ring: "var(--paper)" },
  { title: "ap_s4_t", text: "ap_s4", color: "var(--mist)", ring: "var(--paper)" },
];

// PDFs are kept as they are, so they must be small; photos are made smaller first
const MAX_PDF_BYTES = 1_000_000;

// Reads a document so the MedFund team can open it later.
// Photos are redrawn (smaller, hidden location data removed); PDFs are kept as they are.
// TODO: with the backend, upload to private encrypted storage and keep only a link
async function readDocument(file) {
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) throw new Error("ap_doc_too_big");
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("photo_err_read"));
      reader.readAsDataURL(file);
    });
    return { name: file.name, type: "pdf", data };
  }
  return { name: file.name, type: "image", data: await shrinkPhoto(file, PHOTO_SIZES.prescription) };
}

function DocumentInput({ name, label, file, onChange }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const pick = async (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    setBusy(true);
    try {
      onChange(name, await readDocument(chosen));
      setError("");
    } catch (err) {
      setError(t(err.message.startsWith("photo_") || err.message.startsWith("ap_") ? err.message : "photo_err_read"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="doc-wrap">
      <label className="doc" style={{ cursor: "pointer" }}>
        {t(label)}
        <span className="st" style={file ? undefined : { background: "var(--mist)", color: "var(--blue)" }}>
          {busy ? t("please_wait") : file ? t("ap_attached") : t("ap_upload")}
        </span>
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden disabled={busy} onChange={pick} />
      </label>
      {file && (
        <small className="doc-file">
          {file.type === "pdf" ? "📕" : "🖼"} {file.name}
          <button type="button" className="linkbtn" onClick={() => onChange(name, null)} aria-label={`${t("ph_remove")}: ${file.name}`}>✕</button>
        </small>
      )}
      {error && <small className="form-error">{error}</small>}
    </div>
  );
}

export default function PatientApplicationForm() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [record, save] = useCampaignRecord(user?.id);
  const [tracking, setTracking] = useState(null);
  const [consent, setConsent] = useState(false);
  const [photos, setPhotos] = useState({ main: null, gallery: [] });
  const [photoConsent, setPhotoConsent] = useState(false);
  const [photosPrivate, setPhotosPrivate] = useState(false);
  const [documents, setDocuments] = useState({});
  const [saveError, setSaveError] = useState("");
  const [needs, setNeeds] = useState(() => ({ ...noNeeds(), money: true }));
  const hasNeed = needs.money || needs.blood || needs.organ;
  const setDocument = (name, file) => setDocuments((prev) => ({ ...prev, [name]: file }));
  // photos are optional, but if any are added the patient's permission must be ticked
  const hasPhotos = Boolean(photos.main) || photos.gallery.length > 0;
  const canSubmit = consent && hasNeed && (!hasPhotos || photoConsent);

  const handleSubmit = (e) => {
    e.preventDefault();
    // TODO: send new FormData(e.target) to POST /api/patients when the backend exists
    const form = new FormData(e.target);
    const reg = `MED-2026-PENDING-${String(Date.now()).slice(-4)}`;
    if (user) {
      const newRecord = {
        ...emptyCampaignRecord(),
        ...record,
        application: {
          reg,
          name: form.get("fullName"),
          district: form.get("district"),
          urgent: form.get("urgency") === "urgent",
          disease: form.get("disease"),
          hospital: form.get("hospital"),
          // no money asked for means a goal of 0 — the page then shows only blood or organ help
          need: needs.money ? Number(form.get("amount")) : 0,
          needs,
          submitted: todayISO(),
          // shown on the public page only after the admin approves them;
          // public: false means the team uses the photos only for checking, never on the site
          photos: hasPhotos ? { ...photos, consent: true, public: !photosPrivate } : null,
          // only the MedFund team can open these
          documents: DOCUMENTS.filter((d) => documents[d.name]).map((d) => ({ key: d.name, label: d.label, ...documents[d.name] })),
        },
      };
      // the demo keeps everything in this browser, which holds only a few MB
      try {
        localStorage.setItem("medfund-size-check", JSON.stringify(newRecord));
        localStorage.removeItem("medfund-size-check");
      } catch {
        setSaveError(t("ap_files_too_big"));
        return;
      }
      save(newRecord);
      notifyAdmins("new_application", { name: form.get("fullName"), id: reg });
    }
    setTracking(reg);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (tracking) {
    return (
      <div className="panel" style={{ textAlign: "center" }}>
        <div className="success">
          <div className="ring">✓</div>
          <h3>{t("ap_received")}</h3>
          <p>
            {t("tracking_no")}: <b>{tracking}</b>
            <br />{t("ap_sms")}
          </p>
        </div>
        <div style={{ maxWidth: 420, margin: "0 auto", textAlign: "left" }}>
          {NEXT_STEPS.map((step, i) => (
            <div className="tl" key={step.title}>
              <div className="rail">
                <div className="nd" style={{ background: step.color, borderColor: step.ring }} />
                {i < NEXT_STEPS.length - 1 && <div className="ln" />}
              </div>
              <div className="tx">
                <b>{t(step.title)}</b>
                <p>{t(step.text)}</p>
              </div>
            </div>
          ))}
        </div>
        <Link className="btn btn-blue" href={user ? "/profile" : "/"} style={{ marginTop: 10 }}>
          {user ? t("ap_track_profile") : t("go_home")}
        </Link>
      </div>
    );
  }

  return (
    // re-mounts once the user is known, so their name, phone and email fill in
    <form key={user?.id ?? "guest"} onSubmit={handleSubmit}>
      <div className="panel" style={{ marginBottom: 18 }}>
        <h3>{t("ap_sec1")}</h3>
        <div className="formgrid">
          <div className="field"><label>{t("ap_name_nic")}</label><input name="fullName" required defaultValue={user?.name} placeholder={t("ap_name_ph")} /></div>
          <div className="field"><label>{t("ap_nic")}</label><input name="nic" required placeholder={t("ap_nic_ph")} /></div>
          <div className="field"><label>{t("ap_dob")}</label><input name="dob" type="date" /></div>
          <div className="field"><label>{t("phone")}</label><input name="phone" type="tel" required defaultValue={user?.phone} placeholder="07X XXX XXXX" /></div>
          <div className="field"><label>{t("email")}</label><input name="email" type="email" defaultValue={user?.email} placeholder="name@email.com" /></div>
          <div className="field">
            <label>{t("lbl_district")}</label>
            <select name="district" defaultValue="Colombo">
              {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="field full"><label>{t("ap_address")}</label><input name="address" placeholder={t("ap_address_ph")} /></div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <h3>{t("ap_sec2")}</h3>
        <p>{t("ap_photos_p")}</p>
        <p className="hint">💡 {t("ap_photo_tip")}</p>
        <PhotoUploader photos={photos} onChange={setPhotos} />
        {hasPhotos && (
          <>
            <label className="anon ap-photo-consent">
              <input type="checkbox" checked={photoConsent} onChange={(e) => setPhotoConsent(e.target.checked)} />
              {t("ap_photo_consent")}
            </label>
            <label className="anon ap-photo-consent">
              <input type="checkbox" checked={photosPrivate} onChange={(e) => setPhotosPrivate(e.target.checked)} />
              {t("ap_photo_private")}
            </label>
          </>
        )}
        <div className="note">🛡 {t("ap_photos_note")}</div>
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <h3>{t("ap_sec3")}</h3>
        <div className="formgrid">
          <div className="field"><label>{t("ap_disease")}</label><input name="disease" required placeholder={t("ap_disease_ph")} /></div>
          <div className="field"><label>{t("fact_hospital")}</label><input name="hospital" required placeholder={t("ap_hospital_ph")} /></div>
          <div className="field"><label>{t("ap_doctor")}</label><input name="doctor" placeholder={t("ap_doctor_ph")} /></div>
          <div className="field"><label>{t("ap_treatment")}</label><input name="treatment" placeholder={t("ap_treatment_ph")} /></div>
          <div className="field full"><NeedPicker needs={needs} onChange={setNeeds} /></div>
          {needs.money && (
            <div className="field"><label>{t("ap_amount")}</label><input name="amount" type="number" min="1" required placeholder={t("ap_amount_ph")} /></div>
          )}
          <div className="field"><label>{t("ap_deadline")}</label><input name="deadline" type="date" /></div>
          <div className="field full">
            <label>{t("ap_urgency")}</label>
            <div className="urgopt">
              <label><input type="radio" name="urgency" value="urgent" /> <span><b>⚡ {t("urgent")}</b> — {t("ap_urgent_desc")}</span></label>
              <label><input type="radio" name="urgency" value="normal" defaultChecked /> <span><b>🗓 {t("nonurg")}</b> — {t("ap_normal_desc")}</span></label>
            </div>
          </div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <h3>{t("ap_sec4")} <span className="si">{t("ap_masked")}</span></h3>
        <div className="formgrid">
          <div className="field"><label>{t("bank_bank")}</label><input name="bank" placeholder={t("ap_bank_ph")} /></div>
          <div className="field"><label>{t("bank_branch")}</label><input name="branch" placeholder={t("ap_branch_ph")} /></div>
          <div className="field"><label>{t("bank_holder")}</label><input name="accountHolder" placeholder={t("ap_holder_ph")} /></div>
          <div className="field"><label>{t("bank_number")}</label><input name="accountNumber" placeholder="XXXX XXXX XXXX" /></div>
        </div>
      </div>

      <div className="panel" style={{ marginBottom: 18 }}>
        <h3>{t("ap_sec5")}</h3>
        <p>{t("ap_docs_p")}</p>
        <div className="docgrid">
          {DOCUMENTS.map((d) => <DocumentInput key={d.name} {...d} file={documents[d.name]} onChange={setDocument} />)}
        </div>
      </div>

      <label className="anon" style={{ alignItems: "start", marginBottom: 14 }}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} style={{ marginTop: 3 }} />
        {t("ap_consent")}
      </label>
      {!hasNeed && <p className="form-error">{t("need_pick_one")}</p>}
      {consent && hasNeed && !canSubmit && <p className="form-error">{t("ap_photo_consent_needed")}</p>}
      {saveError && <p className="form-error" role="alert">{saveError}</p>}
      <button type="submit" className="btn btn-green btn-big" style={{ width: "100%", justifyContent: "center", opacity: canSubmit ? 1 : 0.5 }} disabled={!canSubmit}>
        {t("ap_submit")}
      </button>
    </form>
  );
}