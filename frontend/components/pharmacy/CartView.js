"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { getMedicine, medicineName } from "@/lib/pharmacy/medicineCatalog";
import { offersFor } from "@/lib/pharmacy/availability";
import { isSelected, removeFromCart, setCartQty, setLineSelected, setManySelected, useCart } from "@/lib/pharmacy/cartStore";
import { itemsTotal } from "@/lib/pharmacy/orderConfig";
import MedicineImage from "./MedicineImage";
import { QtyStepper } from "./AddToCart";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;

// A tick box that can also show "some ticked"
function TickBox({ checked, partly, disabled, onChange, label }) {
  return (
    <input
      type="checkbox"
      className="cart-tick"
      aria-label={label}
      checked={checked}
      disabled={disabled}
      ref={(el) => {
        if (el) el.indeterminate = Boolean(partly);
      }}
      onChange={(e) => onChange(e.target.checked)}
    />
  );
}

// The cart grouped by pharmacy, like sellers in an online shop. Tick the medicines you want now
// and check out each pharmacy on its own (each one confirms, packs and delivers its own order).
// Unticked medicines stay in the cart for later.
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
    const available = Boolean(offer?.item.inStock) && medicine?.category !== "controlled";
    group.items.push({ ...line, medicine, offer, available, ticked: available && isSelected(line) });
  }

  const buyable = groups.flatMap((g) => g.items.filter((i) => i.available));
  const tickedCount = buyable.filter((i) => i.ticked).length;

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
        <>
          {buyable.length > 0 && (
            <label className="panel cart-all">
              <TickBox
                checked={tickedCount === buyable.length}
                partly={tickedCount > 0 && tickedCount < buyable.length}
                onChange={(on) => setManySelected(null, on, buyable.map((i) => i.medicineId))}
                label={t("cart_select_all")}
              />
              {t("cart_select_all")} ({buyable.length})
              <small className="hint">{t("cart_tick_hint")}</small>
            </label>
          )}

          {groups.map((g) => {
            const groupBuyable = g.items.filter((i) => i.available);
            const ticked = groupBuyable.filter((i) => i.ticked);
            const subtotal = itemsTotal(ticked.map((i) => ({ price: i.offer.item.price, qty: i.qty })));
            return (
              <section key={g.pharmacyId} className="panel cart-group">
                <h3 className="cart-group-head">
                  {groupBuyable.length > 0 && (
                    <TickBox
                      checked={ticked.length === groupBuyable.length}
                      partly={ticked.length > 0 && ticked.length < groupBuyable.length}
                      onChange={(on) => setManySelected(g.pharmacyId, on, groupBuyable.map((i) => i.medicineId))}
                      label={g.pharmacy?.name ?? ""}
                    />
                  )}
                  🏪 {g.pharmacy ? <Link href={`/pharmacies/${g.pharmacyId}`}>{g.pharmacy.name}</Link> : t("cart_gone_pharmacy")}
                </h3>
                <ul className="cart-lines">
                  {g.items.map((i) => (
                    <li key={i.medicineId} className={i.available ? "" : "unavailable"}>
                      <TickBox
                        checked={i.ticked}
                        disabled={!i.available}
                        onChange={(on) => setLineSelected(i.medicineId, i.pharmacyId, on)}
                        label={i.medicine ? medicineName(i.medicine) : i.medicineId}
                      />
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
                {groupBuyable.length > 0 && (
                  <div className="cart-foot">
                    <span>{t("cart_selected_total").replace("{n}", ticked.length)} <b>{rs(subtotal)}</b></span>
                    {ticked.length > 0 ? (
                      <Link className="btn btn-green" href={`/checkout/${g.pharmacyId}`}>{t("cart_checkout")} ({ticked.length}) →</Link>
                    ) : (
                      <span className="hint">{t("cart_tick_some")}</span>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}