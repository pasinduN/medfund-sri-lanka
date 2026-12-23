"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { useLanguage } from "./LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { rememberPage } from "@/lib/afterLogin";

// "Log in or create an account" box. `reason` says what needs an account, e.g. "gate_patient".
// After logging in, the person comes back to this page (see AfterLoginReturn).
export function LoginPrompt({ reason }) {
  const { t } = useLanguage();
  // the page they're on now, e.g. /checkout/ph1?buy=m01&qty=2
  const remember = () => rememberPage(window.location.pathname + window.location.search);

  return (
    <div className="panel login-gate">
      <span className="login-gate-icon" aria-hidden="true">🔒</span>
      <h3>{t("gate_title")}</h3>
      <p>{t(reason)}</p>
      <div className="login-gate-actions">
        <Link className="btn btn-blue" href="/login" onClick={remember}>{t("nav_login")}</Link>
        <Link className="btn btn-green" href="/signup" onClick={remember}>{t("create_account")}</Link>
      </div>
      <small className="hint">{t("gate_free")}</small>
    </div>
  );
}

// Shows its content only to people who are logged in; everyone else sees the prompt
export default function LoginGate({ reason, children }) {
  const { user } = useAuth();
  const hydrated = useHydrated();
  if (!hydrated) return <div className="skeleton" style={{ height: 260 }} />;
  return user ? children : <LoginPrompt reason={reason} />;
}