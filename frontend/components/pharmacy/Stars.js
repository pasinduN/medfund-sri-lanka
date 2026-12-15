"use client";

import { useLanguage } from "@/components/LanguageProvider";

// ★★★★☆ for showing a rating
export function Stars({ value, size = "1rem" }) {
  const { t } = useLanguage();
  const full = Math.round(value);
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={t("stars_label").replace("{n}", value)}>
      {"★".repeat(full)}
      <span className="stars-off">{"★".repeat(5 - full)}</span>
    </span>
  );
}

// Five tappable stars for writing a review; real radio buttons so keyboards and screen readers work
export function StarInput({ value, onChange }) {
  const { t } = useLanguage();
  return (
    <div className="star-input" role="radiogroup" aria-label={t("rv_your_rating")}>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className={n <= value ? "on" : ""} title={t(`rv_star_${n}`)}>
          <input type="radio" name="stars" value={n} checked={value === n} onChange={() => onChange(n)} />
          ★
        </label>
      ))}
      {value > 0 && <span className="star-word">{t(`rv_star_${value}`)}</span>}
    </div>
  );
}