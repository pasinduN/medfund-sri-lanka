"use client";

import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canEditProfile, canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import PharmacyRegisterForm from "./PharmacyRegisterForm";
import PharmacyCredits from "./PharmacyCredits";
import { useFocusCard } from "@/lib/useFocusCard";

const STATUS_ICON = { pending: "🕒", verified: "✅", rejected: "⚠️", suspended: "⛔" };

// Each tool gets its own page in a later commit; set `href` when that page exists.
// `early` tools can be used while the pharmacy waits for verification.
const TOOLS = [
  { icon: "🏪", label: "ph_tool_profile", href: "/pharmacy/profile", early: true },
  { icon: "💊", label: "ph_tool_stock", href: "/pharmacy/stock" },
  { icon: "📦", label: "ph_tool_orders", href: "/pharmacy/orders" },
  { icon: "⭐", label: "ph_tool_reviews", href: "/pharmacy/reviews" },
  { icon: "💬", label: "ph_tool_questions", href: "/pharmacy/questions" },
  { icon: "🔌", label: "ph_tool_pos", href: "/pharmacy/connect" },
];

const DETAILS = [
  ["ph_name", "name"],
  ["ph_licence", "licenceNo"],
  ["ph_pharmacist", "pharmacistName"],
  ["ph_pharmacist_reg", "pharmacistRegNo"],
  ["lbl_district", "district"],
  ["ph_address", "address"],
  ["ph_phone", "phone"],
];

function Notice({ children }) {
  return <div className="panel"><p>{children}</p></div>;
}

function StatusBanner({ pharmacy }) {
  const { t } = useLanguage();
  const { status } = pharmacy;
  return (
    <div className={`ph-status ${status}`} role="status">
      <span className="ic" aria-hidden="true">{STATUS_ICON[status]}</span>
      <div>
        <b>{t(`ph_status_${status}`)}</b>
        <p>{t(`ph_status_${status}_p`).replace("{reason}", t(pharmacy.reason))}</p>
      </div>
    </div>
  );
}

function Tools({ pharmacy }) {
  const { t } = useLanguage();
  const verified = canSell(pharmacy);
  return (
    <div className="panel">
      <h3>{t("ph_tools")}</h3>
      <ul className="ph-tools">
        {TOOLS.map((tool) => {
          const unlocked = verified || (tool.early && canEditProfile(pharmacy));
          const open = unlocked && tool.href;
          const body = (
            <>
              <span aria-hidden="true">{tool.icon}</span>
              {t(tool.label)}
              {!open && <small>{t(unlocked ? "ph_soon" : "ph_locked")}</small>}
            </>
          );
          return (
            <li key={tool.label} className={unlocked ? "" : "locked"}>
              {open ? <Link href={tool.href}>{body}</Link> : body}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function PharmacyDashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  // a "give medicines" notification opens /pharmacy?focus=credit-…
  useFocusCard(hydrated && Boolean(pharmacy));

  let body;
  if (!hydrated) {
    body = <div className="skeleton" style={{ height: 180 }} />;
  } else if (!user) {
    body = <Notice>{t("ph_need_login")} <Link href="/login">{t("nav_login")} →</Link></Notice>;
  } else if (user.role !== "pharmacy") {
    body = <Notice>{t("ph_not_pharmacy")}</Notice>;
  } else if (!pharmacy) {
    body = <PharmacyRegisterForm user={user} />;
  } else {
    body = (
      <>
        <StatusBanner pharmacy={pharmacy} />
        {canSell(pharmacy) && <PharmacyCredits pharmacy={pharmacy} />}
        {canEditProfile(pharmacy) && (!pharmacy.hours || !pharmacy.location) && (
          <div className="form-info ph-gap">
            {t("ph_profile_missing")} <Link href="/pharmacy/profile">{t("ph_tool_profile")} →</Link>
          </div>
        )}
        {pharmacy.status === "rejected" ? (
          <PharmacyRegisterForm user={user} existing={pharmacy} />
        ) : (
          <div className="ph-grid">
            <div className="panel">
              <h3>{t("ph_details")}</h3>
              <dl className="ph-facts">
                {DETAILS.map(([label, field]) => (
                  <div key={field} className="ph-fact">
                    <dt>{t(label)}</dt>
                    <dd>{pharmacy[field]}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <Tools pharmacy={pharmacy} />
          </div>
        )}
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>🏪 {pharmacy?.name ?? t("my_pharmacy")}</h2></div>
        {canSell(pharmacy) && <Link className="btn btn-soft" href={`/pharmacies/${pharmacy.id}`}>{t("ph_view_public")}</Link>}
      </div>
      {body}
    </div>
  );
}