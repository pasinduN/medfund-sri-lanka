"use client";

import Link from "next/link";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { cartCount, useCart } from "@/lib/pharmacy/cartStore";

// 🛒 in the header, with how many items are waiting
export default function CartButton() {
  const { t } = useLanguage();
  const hydrated = useHydrated();
  const count = cartCount(useCart());
  return (
    <Link href="/cart" className="iconbtn cart-btn" aria-label={t("cart_aria").replace("{n}", hydrated ? count : 0)}>
      🛒
      {hydrated && count > 0 && <span className="cart-count">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}