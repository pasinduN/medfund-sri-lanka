"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";

// More photos on a campaign page (hospital, recovery, family). Tap one to see it large.
export default function PatientGallery({ name, reg, photos }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i + 1) % photos.length);
      if (e.key === "ArrowLeft") setOpen((i) => (i - 1 + photos.length) % photos.length);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, photos.length]);

  return (
    <>
      {/* no right-click "Save image"; the mark shows where a copied photo came from */}
      <div className="pgallery" onContextMenu={(e) => e.preventDefault()}>
        {photos.map((src, i) => (
          <button key={src.slice(-24) + i} type="button" onClick={() => setOpen(i)} aria-label={`${t("ph_gallery")} ${i + 1}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- the patient's own uploaded photos */}
            <img src={src} alt="" loading="lazy" draggable={false} />
            <span className="photo-mark small" aria-hidden="true">MedFund</span>
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="pgallery-view" role="dialog" aria-modal="true" aria-label={name} onClick={() => setOpen(null)} onContextMenu={(e) => e.preventDefault()}>
          <div className="pgallery-big" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[open]} alt={`${name} — ${open + 1} / ${photos.length}`} draggable={false} />
            <span className="photo-mark" aria-hidden="true">MedFund · {reg}</span>
          </div>
          <button type="button" className="pgallery-close" onClick={() => setOpen(null)} aria-label={t("menu_close")}>✕</button>
          {photos.length > 1 && <span className="pgallery-count">{open + 1} / {photos.length}</span>}
        </div>
      )}
    </>
  );
}