"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { addToCart } from "@/lib/pharmacy/cartStore";
import { MAX_QTY } from "@/lib/pharmacy/orderConfig";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;

export function QtyStepper({ value, onChange, label }) {
  return (
    <span className="qty" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label="−1">−</button>
      <b aria-live="polite">{value}</b>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= MAX_QTY} aria-label="+1">+</button>
    </span>
  );
}

// Quantity, "Buy now" and "Add to cart" on a medicine page. Controlled medicines never reach here.
// The total changes as the quantity changes. Buy now goes straight to checkout with just this
// medicine and leaves the cart as it is.
export default function AddToCart({ medicine, pharmacy, inStock, price }) {
  const { t } = useLanguage();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!inStock) return <button className="btn btn-green" disabled>🛒 {t("st_out")}</button>;

  return (
    <div className="add-cart">
      <div className="add-cart-qty">
        <span>{t("cart_qty")}</span>
        <QtyStepper value={qty} onChange={(n) => { setQty(n); setAdded(false); }} label={t("cart_qty")} />
        <span className="add-cart-total">
          {t("co_total")} <b aria-live="polite">{rs(price * qty)}</b>
        </span>
      </div>
      <Link className="btn btn-blue" href={`/checkout/${pharmacy.id}?buy=${medicine.id}&qty=${qty}`}>⚡ {t("buy_now")}</Link>
      <button className="btn btn-green" onClick={() => setAdded(addToCart(medicine.id, pharmacy.id, qty))}>
        🛒 {t("cart_add")}
      </button>
      {added && (
        <span className="add-cart-done" role="status">
          ✓ {t("cart_added")} <Link href="/cart">{t("cart_view")} →</Link>
        </span>
      )}
    </div>
  );
}