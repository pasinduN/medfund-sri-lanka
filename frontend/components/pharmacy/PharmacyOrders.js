"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { notify } from "@/lib/notificationStore";
import { todayISO } from "@/lib/dates";
import { canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { updateStock } from "@/lib/pharmacy/stockStore";
import { setOrderStatus, useOrders } from "@/lib/pharmacy/orderStore";
import { itemsTotal, orderTotal } from "@/lib/pharmacy/orderConfig";
import OrderStatus from "./OrderStatus";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;
const time = (iso) => new Date(iso).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" });

const TABS = [
  { id: "new", statuses: ["placed"] },
  { id: "active", statuses: ["accepted", "ready", "on_the_way"] },
  { id: "done", statuses: ["completed", "rejected", "cancelled"] },
];

const REJECT_REASONS = ["rj_out_of_stock", "rj_rx_unclear", "rj_rx_invalid", "rj_no_delivery", "rj_other"];

// What the pharmacy can do next, for each status
function nextStep(order) {
  if (order.status === "accepted") return order.fulfilment === "delivery" ? "on_the_way" : "ready";
  if (order.status === "ready" || order.status === "on_the_way") return "completed";
  return null;
}

function move(order, status, extra = {}) {
  setOrderStatus(order, status, extra);
  notify(order.userId, `order_${status}`, { id: order.id });
}

function RejectForm({ order, onClose }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState(REJECT_REASONS[0]);
  const [outItems, setOutItems] = useState([]);

  const reject = () => {
    // medicines the pharmacy says are out of stock are marked so in its list straight away
    if (reason === "rj_out_of_stock" && outItems.length) {
      updateStock(order.pharmacyId, outItems.map((medicineId) => ({ medicineId, inStock: false })), "manual");
    }
    move(order, "rejected", { rejectReason: reason });
    onClose();
  };

  return (
    <div className="po-reject">
      <label>
        {t("po_reject_why")}
        <select value={reason} onChange={(e) => setReason(e.target.value)}>
          {REJECT_REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}
        </select>
      </label>
      {reason === "rj_out_of_stock" && (
        <fieldset className="po-out">
          <legend>{t("po_which_out")}</legend>
          {order.items.map((i) => (
            <label key={i.medicineId} className="ph-check">
              <input
                type="checkbox"
                checked={outItems.includes(i.medicineId)}
                onChange={(e) => setOutItems((list) => (e.target.checked ? [...list, i.medicineId] : list.filter((id) => id !== i.medicineId)))}
              />
              {i.name}
            </label>
          ))}
        </fieldset>
      )}
      <div className="po-actions">
        <button className="btn btn-line-red" onClick={reject}>✕ {t("po_reject_send")}</button>
        <button className="linkbtn" onClick={onClose}>{t("st_cancel")}</button>
      </div>
    </div>
  );
}

function OrderCard({ order }) {
  const { t } = useLanguage();
  const [rejecting, setRejecting] = useState(false);
  const [rxChecked, setRxChecked] = useState(false);
  const next = nextStep(order);
  const needsRxCheck = Boolean(order.prescription);

  return (
    <li className="panel po-card">
      <div className="po-head">
        <div>
          <b>{order.id}</b> <OrderStatus status={order.status} />
          <small>{time(order.placedAt)}</small>
        </div>
        <b className="po-total">{rs(orderTotal(order))}</b>
      </div>

      <div className="po-body">
        <div>
          <p className="po-who">
            👤 {order.customerName} · <a href={`tel:${order.phone}`}>📞 {order.phone}</a>
          </p>
          <p>
            {order.fulfilment === "delivery" ? `🚚 ${t("co_delivery")}: ${order.address}, ${order.district}` : `🏪 ${t("co_pickup")}`}
          </p>
          {order.note && <p className="hint">“{order.note}”</p>}
          <ul className="co-items">
            {order.items.map((i) => (
              <li key={i.medicineId}>
                <span>
                  {i.name} {i.category === "rx" && <small className="cart-rx">📄</small>}
                  <small className="co-unit">{rs(i.price)} × {i.qty}</small>
                </span>
                <b>{rs(i.price * i.qty)}</b>
              </li>
            ))}
          </ul>
          <dl className="co-totals">
            <div><dt>{t("cart_subtotal")}</dt><dd>{rs(itemsTotal(order.items))}</dd></div>
            {order.fees.map((f) => <div key={f.type}><dt>{t(`fee_${f.type}`)}</dt><dd>{rs(f.amount)}</dd></div>)}
            <div className="co-total"><dt>{t("co_total")} · {t(`pay_${order.payment}`)}</dt><dd>{rs(orderTotal(order))}</dd></div>
          </dl>
        </div>

        {order.prescription && (
          <details className="po-rx">
            <summary>📄 {t("po_view_rx")}</summary>
            {/* eslint-disable-next-line @next/next/no-img-element -- the customer's uploaded photo, kept as a data URL */}
            <img src={order.prescription} alt={t("co_rx_title")} />
            <a href={order.prescription} download={`${order.id}-prescription.jpg`}>⬇ {t("po_rx_download")}</a>
          </details>
        )}
      </div>

      {order.status === "rejected" && <p className="form-error">{t(order.rejectReason)}</p>}

      {order.status === "placed" && !rejecting && (
        <div className="po-actions">
          {needsRxCheck && (
            <label className="ph-check po-rx-check">
              <input type="checkbox" checked={rxChecked} onChange={(e) => setRxChecked(e.target.checked)} />
              {t("po_rx_checked")}
            </label>
          )}
          <button className="btn btn-green" disabled={needsRxCheck && !rxChecked} onClick={() => move(order, "accepted")}>
            ✅ {t("po_accept")}
          </button>
          <button className="btn btn-soft" onClick={() => setRejecting(true)}>✕ {t("po_reject")}</button>
        </div>
      )}
      {rejecting && <RejectForm order={order} onClose={() => setRejecting(false)} />}

      {next && (
        <div className="po-actions">
          <button
            className="btn btn-blue"
            onClick={() => move(order, next, next === "completed" ? { completedOn: todayISO() } : {})}
          >
            {t(`po_to_${next}`)}
          </button>
        </div>
      )}

      {["accepted", "ready", "on_the_way", "completed"].includes(order.status) && (
        <Link className="linkbtn po-receipt" href={`/orders/${order.id}/receipt`}>🧾 {t("rc_open")}</Link>
      )}
    </li>
  );
}

export default function PharmacyOrders() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  const orders = useOrders().filter((o) => o.pharmacyId === pharmacy?.id);
  const [tab, setTab] = useState("new");

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 300 }} />;
  else if (!canSell(pharmacy)) body = <div className="panel"><p>{t("st_locked")}</p></div>;
  else {
    const shown = orders.filter((o) => TABS.find((x) => x.id === tab).statuses.includes(o.status));
    body = (
      <>
        <div className="authtabs admin-tabs" role="tablist">
          {TABS.map((x) => {
            const count = orders.filter((o) => x.statuses.includes(o.status)).length;
            return (
              <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? "on" : ""} onClick={() => setTab(x.id)}>
                {t(`po_tab_${x.id}`)} {count > 0 && <span className="dr-count">{count}</span>}
              </button>
            );
          })}
        </div>
        {shown.length === 0 ? (
          <div className="panel po-empty"><p>{t(`po_none_${tab}`)}</p></div>
        ) : (
          <ul className="po-list">
            {/* keyed by status so the action buttons reset after every step */}
            {shown.map((o) => <OrderCard key={`${o.id}-${o.status}`} order={o} />)}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>📦 {t("ph_tool_orders")}</h2></div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      {body}
    </div>
  );
}