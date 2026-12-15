"use client";

import { useLanguage } from "@/components/LanguageProvider";
import { summarise, usePharmacyReviews } from "@/lib/pharmacy/reviewStore";

// "⭐ 4.7 (3)" on cards and pages, or "⭐ New" before anyone has reviewed the pharmacy
export default function PharmacyRating({ pharmacy }) {
  const { t } = useLanguage();
  const { average, count } = summarise(usePharmacyReviews(pharmacy.id));
  if (count === 0) return <span className="ph-rating new">⭐ {t("rating_new")}</span>;
  return (
    <span className="ph-rating" aria-label={t("rating_aria").replace("{avg}", average).replace("{n}", count)}>
      ⭐ {average.toFixed(1)} <small>({count})</small>
    </span>
  );
}