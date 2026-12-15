"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { formatDate } from "@/lib/dates";
import { useOrders } from "@/lib/pharmacy/orderStore";
import { orderTotal } from "@/lib/pharmacy/orderConfig";
import OrderStatus from "./OrderStatus";

export default function MyOrders() {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const orders = useOrders().filter((o) => o.userId === user?.id);

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 220 }} />;
  else if (!user) body = <div className="panel"><p>{t("co_login")} <Link href="/login">{t("nav_login")} →</Link></p></div>;
  else if (orders.length === 0) {
    body = (
      <div className="panel cart-empty">
        <p>{t("mo_none")}</p>
        <Link className="btn btn-blue" href="/medicines">{t("nav_medicines")}</Link>
      </div>
    );
  } else {
    body = (
      <ul className="panel ph-rows">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/orders/${o.id}`} className="ph-row">
              <span className="ph-row-name"><b>{o.pharmacyName}</b></span>
              <span className="ph-row-meta">
                <span>{o.id} · {formatDate(o.placedOn, lang)}</span>
                <span>{t("mo_items").replace("{n}", o.items.reduce((s, i) => s + i.qty, 0))} · Rs {orderTotal(o).toLocaleString("en-LK")}</span>
                <OrderStatus status={o.status} />
              </span>
              <span className="ph-row-go" aria-hidden="true">›</span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head"><div><h2>📦 {t("mo_title")}</h2></div></div>
      {body}
    </div>
  );
}