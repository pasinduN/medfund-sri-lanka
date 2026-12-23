"use client";

import { useState } from "react";
import { useLanguage } from "./LanguageProvider";
import { PHOTO_SIZES, shrinkPhoto } from "@/lib/pharmacy/photo";

const MAX_GALLERY = 6;
const ACCEPT = "image/jpeg,image/png,image/webp";

// The main photo and up to 6 more. Each photo is made smaller and its hidden location data
// is removed before it is kept. `photos` is { main, gallery }; `onChange` gets the new value.
export default function PhotoUploader({ photos, onChange }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const shrinkAll = async (files) => {
    setBusy(true);
    setError("");
    const done = [];
    for (const file of files) {
      try {
        done.push(await shrinkPhoto(file, PHOTO_SIZES.patient));
      } catch (err) {
        setError(t(err.message.startsWith("photo_") ? err.message : "photo_err_read"));
      }
    }
    setBusy(false);
    return done;
  };

  const handleMain = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const [main] = await shrinkAll([file]);
    if (main) onChange({ ...photos, main });
  };

  const handleGallery = async (e) => {
    const files = [...e.target.files].slice(0, MAX_GALLERY - photos.gallery.length);
    e.target.value = "";
    const added = await shrinkAll(files);
    if (added.length) onChange({ ...photos, gallery: [...photos.gallery, ...added] });
  };

  return (
    <>
      <div className="photorow">
        <label className="mainphoto">
          {photos.main ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photos.main} alt={t("ph_main")} />
          ) : (
            <span>📷<br />{t("ph_main")}<br /><small>{busy ? t("please_wait") : t("ph_tap")}</small></span>
          )}
          <input type="file" accept={ACCEPT} hidden disabled={busy} onChange={handleMain} />
        </label>

        <div className="thumbs">
          {photos.gallery.map((src, i) => (
            <div className="thumb" key={src.slice(-24) + i}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={t("ph_gallery")} />
              <button
                type="button"
                title={t("ph_remove")}
                aria-label={t("ph_remove")}
                onClick={() => onChange({ ...photos, gallery: photos.gallery.filter((_, j) => j !== i) })}
              >
                ✕
              </button>
            </div>
          ))}
          {photos.gallery.length < MAX_GALLERY && (
            <label className="addthumb">
              {busy ? "…" : "＋"}
              <input type="file" accept={ACCEPT} multiple hidden disabled={busy} onChange={handleGallery} />
            </label>
          )}
        </div>
      </div>
      {photos.main && (
        <button type="button" className="linkbtn ph-remove-main" onClick={() => onChange({ ...photos, main: null })}>
          ✕ {t("ph_remove")} ({t("ph_main")})
        </button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  );
}