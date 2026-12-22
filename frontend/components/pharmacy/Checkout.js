"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DISTRICTS } from "@/lib/constants";
import { normalisePhone } from "@/lib/demoAuth";
import { notify } from "@/lib/notificationStore";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useAllStock } from "@/lib/pharmacy/stockStore";
import { getMedicine, medicineName } from "@/lib/pharmacy/medicineCatalog";
import { offersFor } from "@/lib/pharmacy/availability";
import { isSelected, removeOrderedFromCart, useCart } from "@/lib/pharmacy/cartStore";
import { MAX_QTY, PAYMENT_METHODS, itemsTotal, orderFees } from "@/lib/pharmacy/orderConfig";
import { placeOrder } from "@/lib/pharmacy/orderStore";
import { PHOTO_SIZES, shrinkPhoto } from "@/lib/pharmacy/photo";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;

function PrescriptionUpload({ value, onChange }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      onChange(await shrinkPhoto(file, PHOTO_SIZES.prescription));
      setError("");
    } catch (err) {
      setError(t(err.message.startsWith("photo_") ? err.message : "photo_err_read"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <fieldset className="field full ph-fieldset co-rx">
      <legend>📄 {t("co_rx_title")}</legend>
      <p className="hint">{t("co_rx_p")}</p>
      {value && (
        // eslint-disable-next-line @next/next/no-img-element -- a local preview of the photo just chosen
        <img className="co-rx-preview" src={value} alt={t("co_rx_title")} />
      )}
      <label className="btn btn-soft co-rx-pick">
        {busy ? t("please_wait") : value ? `📷 ${t("photo_change")}` : `📷 ${t("co_rx_add")}`}
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} hidden disabled={busy} />
      </label>
      {error && <small className="photo-error" role="alert">{error}</small>}
      <small className="hint">🔒 {t("co_rx_private")}</small>
    </fieldset>
  );
}

function CheckoutForm({ pharmacy, items, user, fromCart }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [district, setDistrict] = useState(pharmacy.district);
  const [fulfilment, setFulfilment] = useState("pickup");
  const [prescription, setPrescription] = useState(null);
  const [error, setError] = useState("");

  const needsRx = items.some((i) => i.medicine.category === "rx");
  const canDeliver = Boolean(pharmacy.delivery?.districts.includes(district));
  const method = canDeliver ? fulfilment : "pickup";
  const fees = orderFees(method, pharmacy);
  const subtotal = itemsTotal(items);
  const total = subtotal + fees.reduce((sum, f) => sum + f.amount, 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const phone = normalisePhone(String(form.get("phone")));
    const address = String(form.get("address") ?? "").trim();

    if (!/^0\d{9}$/.test(phone)) return setError(t("ph_err_phone"));
    if (method === "delivery" && address.length < 8) return setError(t("co_err_address"));
    if (needsRx && !prescription) return setError(t("co_err_rx"));

    const order = placeOrder({
      userId: user.id,
      customerName: user.name,
      phone,
      pharmacyId: pharmacy.id,
      pharmacyName: pharmacy.name,
      items: items.map((i) => ({ medicineId: i.medicine.id, name: medicineName(i.medicine), pack: i.medicine.pack, category: i.medicine.category, price: i.price, qty: i.qty })),
      fulfilment: method,
      district,
      address: method === "delivery" ? address : "",
      note: String(form.get("note") ?? "").trim().slice(0, 300),
      fees,
      payment: "cod",
      prescription: needsRx ? prescription : null,
    });
    if (!order) return setError(t("photo_err_full"));

    // a "Buy now" order leaves the cart untouched; otherwise only what was ordered leaves it
    if (fromCart) removeOrderedFromCart(pharmacy.id, items.map((i) => i.medicine.id));
    if (pharmacy.accountId) notify(pharmacy.accountId, "new_order", { id: order.id });
    router.push(`/orders/${order.id}`);
  };

  return (
    <form className="co-grid" onSubmit={handleSubmit}>
      <div className="panel formgrid">
        <div className="field">
          <label htmlFor="co-district">{t("co_your_district")}</label>
          <select id="co-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="co-phone">{t("phone")}</label>
          <input id="co-phone" name="phone" type="tel" required defaultValue={user.phone} />
        </div>

        <fieldset className="field full ph-fieldset">
          <legend>{t("co_how")}</legend>
          <label className="ph-check">
            <input type="radio" name="fulfilment" checked={method === "pickup"} onChange={() => setFulfilment("pickup")} />
            🏪 {t("co_pickup")} <small className="hint">· {pharmacy.address}</small>
          </label>
          <label className={`ph-check ${canDeliver ? "" : "disabled"}`}>
            <input type="radio" name="fulfilment" disabled={!canDeliver} checked={method === "delivery"} onChange={() => setFulfilment("delivery")} />
            🚚 {t("co_delivery")}
            <small className="hint">
              · {canDeliver ? rs(pharmacy.delivery.fee) : t("co_no_delivery").replace("{district}", district)}
            </small>
          </label>
          {method === "delivery" && (
            <div className="field">
              <label htmlFor="co-address">{t("co_address")}</label>
              <textarea id="co-address" name="address" rows={2} required />
            </div>
          )}
        </fieldset>

        {needsRx && <PrescriptionUpload value={prescription} onChange={setPrescription} />}

        <div className="field full">
          <label htmlFor="co-note">{t("co_note")}</label>
          <input id="co-note" name="note" maxLength={300} placeholder={t("co_note_ph")} />
        </div>

        <fieldset className="field full ph-fieldset">
          <legend>{t("co_payment")}</legend>
          {PAYMENT_METHODS.map((p) => (
            <label key={p.id} className={`ph-check ${p.enabled ? "" : "disabled"}`}>
              <input type="radio" name="payment" disabled={!p.enabled} defaultChecked={p.id === "cod"} />
              {t(`pay_${p.id}`)} {!p.enabled && <small className="hint">· {t("ph_soon")}</small>}
            </label>
          ))}
        </fieldset>
      </div>

      <aside className="panel co-summary">
        <h3>🏪 {pharmacy.name}</h3>
        <ul className="co-items">
          {items.map((i) => (
            <li key={i.medicine.id}>
              <span>
                {medicineName(i.medicine)}
                <small className="co-unit">{rs(i.price)} × {i.qty}</small>
              </span>
              <b>{rs(i.price * i.qty)}</b>
            </li>
          ))}
        </ul>
        <dl className="co-totals">
          <div><dt>{t("cart_subtotal")}</dt><dd>{rs(subtotal)}</dd></div>
          {fees.map((f) => <div key={f.type}><dt>{t(`fee_${f.type}`)}</dt><dd>{rs(f.amount)}</dd></div>)}
          <div className="co-total"><dt>{t("co_total")}</dt><dd>{rs(total)}</dd></div>
        </dl>
        <p className="hint">{t("co_pay_on")}</p>
        {error && <div className="form-error" role="alert">{error}</div>}
        <button type="submit" className="btn btn-green btn-big">{t("co_place")}</button>
        <p className="hint">{t("co_after")}</p>
      </aside>
    </form>
  );
}

export default function Checkout({ pharmacyId, buyNow }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const lines = useCart();
  const pharmacies = usePharmacies();
  const allStock = useAllStock();

  let body;
  if (!hydrated) {
    body = <div className="skeleton" style={{ height: 360 }} />;
  } else if (!user) {
    body = <div className="panel"><p>{t("co_login")} <Link href="/login">{t("nav_login")} →</Link></p></div>;
  } else {
    // only lines that can still be bought here today, at today's price
    const chosen = buyNow
      ? [{ medicineId: buyNow.medicineId, qty: Math.max(1, Math.min(MAX_QTY, Math.round(buyNow.qty))) }]
      : lines.filter((l) => l.pharmacyId === pharmacyId && isSelected(l));
    const items = chosen
      .map((l) => {
        const medicine = getMedicine(l.medicineId);
        const offer = medicine && offersFor(l.medicineId, pharmacies, allStock).find((o) => o.pharmacy.id === pharmacyId);
        return offer?.item.inStock && medicine.category !== "controlled" ? { medicine, price: offer.item.price, qty: l.qty, pharmacy: offer.pharmacy } : null;
      })
      .filter(Boolean);

    body = items.length === 0
      ? <div className="panel"><p>{t("co_nothing")} <Link href="/cart">{t("cart_title")} →</Link></p></div>
      : <CheckoutForm pharmacy={items[0].pharmacy} items={items} user={user} fromCart={!buyNow} />;
  }

  return (
    <div className="wrap ph-page">
      {buyNow ? (
        <Link className="linkbtn od-back" href={`/medicines/${buyNow.medicineId}/${pharmacyId}`}>← {t("co_back_medicine")}</Link>
      ) : (
        <Link className="linkbtn od-back" href="/cart">← {t("cart_title")}</Link>
      )}
      <div className="sec-head"><div><h2>{t("co_title")}</h2></div></div>
      {body}
    </div>
  );
}