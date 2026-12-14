"use client";

import { useLanguage } from "@/components/LanguageProvider";

// Ratings arrive with reviews in the next commit; until then every pharmacy shows as new.
// Cards and pages use this one component, so only this file changes then.
export default function PharmacyRating() {
  const { t } = useLanguage();
  return <span className="ph-rating new">⭐ {t("rating_new")}</span>;
}