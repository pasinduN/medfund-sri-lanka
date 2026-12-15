"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { getMedicine, medicineName } from "@/lib/pharmacy/medicineCatalog";
import { offersFor } from "@/lib/pharmacy/availability";
import { removeFromCart, setCartQty, useCart } from "@/lib/pharmacy/cartStore";
import { itemsTotal } from "@/lib/pharmacy/orderConfig";
import MedicineImage from "./MedicineImage";
import { QtyStepper } from "./AddToCart";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;

// The cart grouped by pharmacy, like sellers in an online shop. Each pharmacy is checked out
// on its own, because each one confirms, packs and delivers its own order.
export default function CartView() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const lines = useCart();
  const pharmacies = usePharmacies();
  const allStock = useAllStock();

  if (!hydrated) return <div className="wrap ph-page"><div className="skeleton" style={{ height: 260 }} /></div>;

  // Check every line against today's stock: prices can change and items can sell out
  const groups = [];
  for (const line of lines) {
    const medicine = getMedicine(line.medicineId);
    const offer = medicine && offersFor(line.medicineId, pharmacies, allStock).find((o) => o.pharmacy.id === line.pharmacyId);
    let group = groups.find((g) => g.pharmacyId === line.pharmacyId);
    if (!group) {
      group = { pharmacyId: line.pharmacyId, pharmacy: offer?.pharmacy ?? pharmacies.find((p) => p.id === line.pharmacyId), items: [] };
      groups.push(group);
    }
    group.items.push({ ...line, medicine, offer, available: Boolean(offer?.item.inStock) && medicine?.category !== "controlled" });
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>🛒 {t("cart_title")}</h2></div>
      </div>

      {groups.length === 0 ? (
        <div className="panel cart-empty">
          <p>{t("cart_empty")}</p>
          <Link className="btn btn-blue" href="/medicines">{t("nav_medicines")}</Link>
        </div>
      ) : (
        groups.map((g) => {
          const ready = g.items.filter((i) => i.available);
          const subtotal = itemsTotal(ready.map((i) => ({ price: i.offer.item.price, qty: i.qty })));
          return (
            <section key={g.pharmacyId} className="panel cart-group">
              <h3>🏪 {g.pharmacy ? <Link href={`/pharmacies/${g.pharmacyId}`}>{g.pharmacy.name}</Link> : t("cart_gone_pharmacy")}</h3>
              <ul className="cart-lines">
                {g.items.map((i) => (
                  <li key={i.medicineId} className={i.available ? "" : "unavailable"}>
                    {i.medicine && <MedicineImage medicine={i.medicine} image={i.offer?.item.image} size={64} />}
                    <div className="cart-name">
                      <b>{i.medicine ? medicineName(i.medicine) : i.medicineId}</b>
                      <small>{i.medicine?.pack}</small>
                      {i.medicine?.category === "rx" && <small className="cart-rx">📄 {t("cart_needs_rx")}</small>}
                      {!i.available && <small className="cart-gone">{t("cart_unavailable")}</small>}
                    </div>
                    {i.available && (
                      <>
                        <QtyStepper value={i.qty} onChange={(n) => setCartQty(i.medicineId, i.pharmacyId, n)} label={t("cart_qty")} />
                        <b className="cart-price">{rs(i.offer.item.price * i.qty)}</b>
                      </>
                    )}
                    <button
                      className="st-remove"
                      aria-label={`${t("st_remove")}: ${i.medicine ? medicineName(i.medicine) : ""}`}
                      onClick={() => removeFromCart(i.medicineId, i.pharmacyId)}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
              {ready.length > 0 && (
                <div className="cart-foot">
                  <span>{t("cart_subtotal")} <b>{rs(subtotal)}</b></span>
                  <Link className="btn btn-green" href={`/checkout/${g.pharmacyId}`}>{t("cart_checkout")} →</Link>
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}