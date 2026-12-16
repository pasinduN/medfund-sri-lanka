"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { formatDate } from "@/lib/dates";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useOrders } from "@/lib/pharmacy/orderStore";
import { itemsTotal, orderTotal } from "@/lib/pharmacy/orderConfig";

const rs = (n) => `Rs ${n.toLocaleString("en-LK")}`;

// A printable receipt. The customer who ordered and the pharmacy that sold can open it.
// TODO: with POS integration, show the POS bill number here too
export default function Receipt({ orderId }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const order = useOrders().find((o) => o.id === orderId);
  const pharmacy = usePharmacies().find((p) => p.id === order?.pharmacyId);

  if (!hydrated) return <div className="wrap ph-page"><div className="skeleton" style={{ height: 420 }} /></div>;

  const allowed = order && user && (order.userId === user.id || (pharmacy && pharmacy.accountId === user.id));
  const issued = order && ["accepted", "ready", "on_the_way", "completed"].includes(order.status);
  if (!allowed || !issued) {
    return <div className="wrap ph-page"><div className="panel"><p>{t("mo_not_found")}</p></div></div>;
  }

  const paid = order.status === "completed";

  return (
    <div className="wrap ph-page">
      <div className="rc-tools">
        <Link className="linkbtn" href={order.userId === user.id ? `/orders/${order.id}` : "/pharmacy/orders"}>← {t("mo_order")} {order.id}</Link>
        <button className="btn btn-blue" onClick={() => window.print()}>🖨 {t("rc_print")}</button>
      </div>

      <article className="receipt">
        <div className="rc-top">
          <div>
            <b className="rc-brand">MedFund</b>
            <small>{t("rc_via")}</small>
          </div>
          <span className={paid ? "rc-paid" : "rc-due"}>{t(paid ? "rc_paid" : "rc_due")}</span>
        </div>

        <section className="rc-shop">
          <b>{pharmacy?.name ?? order.pharmacyName}</b>
          {pharmacy && (
            <>
              <span>{pharmacy.address}</span>
              <span>📞 {pharmacy.phone} · {t("pp_licence").replace("{no}", pharmacy.licenceNo)}</span>
            </>
          )}
        </section>

        <dl className="rc-meta">
          <div><dt>{t("rc_no")}</dt><dd>{order.id}</dd></div>
          <div><dt>{t("rc_date")}</dt><dd>{formatDate(order.completedOn ?? order.placedOn, lang)}</dd></div>
          <div><dt>{t("rc_customer")}</dt><dd>{order.customerName} · {order.phone}</dd></div>
          <div><dt>{t("co_how")}</dt><dd>{order.fulfilment === "delivery" ? `${t("co_delivery")} · ${order.district}` : t("co_pickup")}</dd></div>
        </dl>

        <table className="rc-items">
          <thead>
            <tr><th>{t("rc_item")}</th><th>{t("cart_qty")}</th><th>{t("rc_price")}</th><th>{t("rc_amount")}</th></tr>
          </thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.medicineId}>
                <td>{i.name}<small>{i.pack}</small></td>
                <td>{i.qty}</td>
                <td>{rs(i.price)}</td>
                <td>{rs(i.price * i.qty)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="co-totals rc-totals">
          <div><dt>{t("cart_subtotal")}</dt><dd>{rs(itemsTotal(order.items))}</dd></div>
          {order.fees.map((f) => <div key={f.type}><dt>{t(`fee_${f.type}`)}</dt><dd>{rs(f.amount)}</dd></div>)}
          <div className="co-total"><dt>{t("co_total")}</dt><dd>{rs(orderTotal(order))}</dd></div>
          <div><dt>{t("co_payment")}</dt><dd>{t(`pay_${order.payment}`)}</dd></div>
        </dl>

        {order.prescription && pharmacy && (
          <p className="rc-note">📄 {t("rc_rx_note").replace("{name}", pharmacy.pharmacistName)}</p>
        )}
        <p className="rc-thanks">{t("rc_thanks")}</p>
      </article>
    </div>
  );
}