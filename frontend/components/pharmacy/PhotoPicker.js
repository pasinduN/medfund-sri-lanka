"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { shrinkPhoto } from "@/lib/pharmacy/photo";
import MedicineImage from "./MedicineImage";

// A small photo with "change" and "remove" buttons. `onChange` gets a data URL,
// or null to remove, and returns false if the photo couldn't be saved.
export default function PhotoPicker({ medicine, image, onChange }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await shrinkPhoto(file);
      setError(onChange(dataUrl) === false ? t("photo_err_full") : "");
    } catch (err) {
      setError(t(err.message.startsWith("photo_") ? err.message : "photo_err_read"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-pick">
      <MedicineImage medicine={medicine} image={image} size={72} />
      <div className="photo-actions">
        <label className="linkbtn">
          {busy ? t("please_wait") : image ? `📷 ${t("photo_change")}` : `📷 ${t("photo_add")}`}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} hidden disabled={busy} />
        </label>
        {image && (
          <button type="button" className="linkbtn photo-remove" onClick={() => onChange(null)}>
            {t("photo_remove")}
          </button>
        )}
      </div>
      {error && <small className="photo-error" role="alert">{error}</small>}
    </div>
  );
}