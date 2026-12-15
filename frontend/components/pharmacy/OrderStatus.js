"use client";

import { useLanguage } from "@/components/LanguageProvider";

const ICON = { placed: "🕒", accepted: "✅", ready: "🏪", on_the_way: "🚚", completed: "🎉", rejected: "✕", cancelled: "↩" };

export default function OrderStatus({ status }) {
  const { t } = useLanguage();
  return <span className={`order-status ${status}`}>{ICON[status]} {t(`os_${status}`)}</span>;
}