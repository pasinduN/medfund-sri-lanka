"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { notify } from "@/lib/notificationStore";
import { formatDate } from "@/lib/dates";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { cancelOrder, useOrders } from "@/lib/pharmacy/orderStore";
import { itemsTotal, orderTotal } from "@/lib/pharmacy/orderConfig";
import OrderStatus from "./OrderStatus";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;
const time = (iso) => new Date(iso).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" });

export default function OrderDetail({ orderId }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const order = useOrders().find((o) => o.id === orderId);
  const pharmacy = usePharmacies().find((p) => p.id === order?.pharmacyId);

  if (!hydrated) return <div className="wrap ph-page"><div className="skeleton" style={{ height: 360 }} /></div>;

  // Only the customer who placed it can see an order (the pharmacy sees it in its own list)
  if (!order || !user || order.userId !== user.id) {
    return (
      <div className="wrap ph-page">
        <div className="panel"><p>{t("mo_not_found")}</p><Link className="btn btn-blue" href="/orders">{t("mo_title")}</Link></div>
      </div>
    );
  }

  const cancel = () => {
    if (!window.confirm(t("mo_cancel_confirm"))) return;
    if (cancelOrder(order) && pharmacy?.accountId) notify(pharmacy.accountId, "order_cancelled", { id: order.id });
  };

  return (
    <div className="wrap ph-page">
      <Link className="linkbtn od-back" href="/orders">← {t("mo_title")}</Link>

      <div className="panel mo-head">
        <div>
          <h2>{t("mo_order")} {order.id}</h2>
          <p className="hint">{formatDate(order.placedOn, lang)} · {order.pharmacyName}</p>
        </div>
        <OrderStatus status={order.status} />
      </div>

      <p className="mo-next">{t(`mo_next_${order.status}`)}</p>
      {order.status === "rejected" && order.rejectReason && <p className="form-error">{t(order.rejectReason)}</p>}

      <div className="co-grid">
        <div className="panel">
          <h3>{t("mo_timeline")}</h3>
          <ol className="mo-timeline">
            {order.history.map((h) => (
              <li key={h.at}><OrderStatus status={h.status} /> <small>{time(h.at)}</small></li>
            ))}
          </ol>
          <h3>{order.fulfilment === "delivery" ? `🚚 ${t("co_delivery")}` : `🏪 ${t("co_pickup")}`}</h3>
          <p>{order.fulfilment === "delivery" ? `${order.address}, ${order.district}` : pharmacy?.address}</p>
          {order.note && <p className="hint">“{order.note}”</p>}
          {order.prescription && <p className="hint">📄 {t("mo_rx_sent")}</p>}
          {order.status === "placed" && (
            <button className="btn btn-soft mo-cancel" onClick={cancel}>{t("mo_cancel")}</button>
          )}
          <div className="mo-links">
            {["accepted", "ready", "on_the_way", "completed"].includes(order.status) && (
              <Link className="btn btn-soft" href={`/orders/${order.id}/receipt`}>🧾 {t("rc_open")}</Link>
            )}
            {order.status === "completed" && (
              <Link className="btn btn-green" href={`/pharmacies/${order.pharmacyId}#reviews`}>⭐ {t("mo_rate")}</Link>
            )}
          </div>
        </div>

        <aside className="panel co-summary">
          <ul className="co-items">
            {order.items.map((i) => (
              <li key={i.medicineId}>
                <span>
                  {i.name}
                  <small className="co-unit">{rs(i.price)} × {i.qty}</small>
                </span>
                <b>{rs(i.price * i.qty)}</b>
              </li>
            ))}
          </ul>
          <dl className="co-totals">
            <div><dt>{t("cart_subtotal")}</dt><dd>{rs(itemsTotal(order.items))}</dd></div>
            {order.fees.map((f) => <div key={f.type}><dt>{t(`fee_${f.type}`)}</dt><dd>{rs(f.amount)}</dd></div>)}
            <div className="co-total"><dt>{t("co_total")}</dt><dd>{rs(orderTotal(order))}</dd></div>
          </dl>
          <p className="hint">{t(`pay_${order.payment}`)}</p>
          {pharmacy && <a className="btn btn-blue" href={`tel:${pharmacy.phone}`}>{t("pp_call")} {pharmacy.name}</a>}
        </aside>
      </div>
    </div>
  );
}