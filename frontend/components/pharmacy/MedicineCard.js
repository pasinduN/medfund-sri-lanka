"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { medicineName } from "@/lib/pharmacy/medicineCatalog";
import MedicineImage from "./MedicineImage";
import PharmacyRating from "./PharmacyRating";

// One medicine at one pharmacy, like a product card in an online shop.
// `km` is how far the pharmacy's district is from the one the customer chose.
export default function MedicineCard({ offer, km = 0 }) {
  const { t } = useLanguage();
  const { medicine, pharmacy, item, state } = offer;
  return (
    <Link href={`/medicines/${medicine.id}/${pharmacy.id}`} className="med-card">
      <MedicineImage medicine={medicine} image={item.image} />
      <span className="med-card-body">
        <b className="med-card-name">{medicineName(medicine)}</b>
        <small>{medicine.pack}</small>
        <span className="med-card-price">Rs {item.price.toLocaleString("en-LK")}</span>
        {medicine.category !== "otc" && <span className={`st-cat ${medicine.category}`}>{t(`med_cat_${medicine.category}`)}</span>}
        <span className="med-card-shop">
          <span className="med-card-pharmacy">🏪 {pharmacy.name}</span>
          <PharmacyRating pharmacy={pharmacy} />
        </span>
        <small>
          📍 {pharmacy.district}
          {km > 0 && Number.isFinite(km) && ` · ${t("ms_km_away").replace("{km}", km)}`}
          {pharmacy.delivery && ` · 🚚 ${t("ph_card_delivers")}`}
        </small>
        {state === "stale" && <small className="med-card-stale">⚠ {t("ms_call_first")}</small>}
      </span>
    </Link>
  );
}