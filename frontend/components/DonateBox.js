"use client";

import { useState } from "react";
import ProgressBar from "./ProgressBar";
import { useDonate } from "./DonateProvider";
import { formatRs, percentRaised } from "@/lib/format";
import { useHolds } from "@/lib/moderationStore";
import { useLanguage } from "./LanguageProvider";
import Link from "next/link";
import OfferHelpModal from "./OfferHelpModal";
import { patientNeeds } from "@/lib/needs";
import { useMyPatientId } from "@/lib/ownership";
import { useExtraDays } from "@/lib/campaignStore";

export default function DonateBox({ patient: p }) {
  const { openDonate } = useDonate();
  const [copied, setCopied] = useState(false);
  const pct = percentRaised(p);
  const { t } = useLanguage();
  const hold = useHolds()[p.id];
  const needs = patientNeeds(p);
  const isOwner = useMyPatientId() === p.id;
  const daysLeft = p.days + useExtraDays(p.id);
  const [offering, setOffering] = useState(null); // "blood" | "organ" | null

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      // clipboard can be blocked (e.g. http on mobile) — still show the message
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2600);
  };

  if (p.closed) {
    return (
      <div className="donate-box">
        <div className="closed-banner">🎉 {t("goal_closed_auto")}</div>
        <div style={{ marginTop: 16 }}>
          <ProgressBar percent={100} />
          <div className="mini-stats" style={{ marginTop: 8 }}>
            <span><b>{formatRs(p.got)}</b> {t("raised")}{p.donors && <> · {t("donors_n").replace("{n}", p.donors)}</>}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="donate-box" id="help">
      {p.urgent && <span className="days">⏳ {t("days_left").replace("{n}", daysLeft)}</span>}
      {needs.money && (
        <>
          <div className="big-amt">
            {formatRs(p.got)} <span>{t("of_goal").replace("{goal}", formatRs(p.need))}</span>
          </div>
          <ProgressBar percent={pct} />
          <div className="mini-stats">
            <span><b>{Math.round(pct)}%</b> {t("funded")}</span>
            <span><b>{formatRs(p.need - p.got)}</b> {t("to_go")}</span>
          </div>
        </>
      )}
      {hold && (
        <div className={`hold-banner ${hold.status}`}>
          <b>{hold.status === "closed" ? "⛔" : "⏸"} {t(hold.status === "closed" ? "hold_closed_h" : "hold_paused_h")}</b>
          <span>{t(hold.reason)}</span>
        </div>
      )}
      {isOwner ? (
        // the family doesn't donate to their own campaign; they look for donors instead
        <div className="owner-box">
          <b>💙 {t("owner_h")}</b>
          {needs.blood && (
            <Link className="btn btn-blue" href={`/donors?q=${encodeURIComponent(needs.bloodGroup)}`}>
              🔎 {t("owner_find").replace("{group}", needs.bloodGroup)}
            </Link>
          )}
          {(needs.blood || needs.organ) && (
            <Link className="btn btn-soft" href="/profile?focus=offers">🙋 {t("owner_offers")}</Link>
          )}
        </div>
      ) : (
        <div className="help-choice">
          {(needs.blood || needs.organ) && <p className="help-choice-q">{t("help_how")}</p>}
          {needs.money && (
            <button className="btn btn-green btn-big" onClick={() => openDonate(p)} disabled={Boolean(hold)}>
              💰 {t("donate_to").replace("{name}", p.name.split(" ")[0])}
            </button>
          )}
          {needs.blood && (
            <button className="btn btn-blood" onClick={() => setOffering("blood")} disabled={Boolean(hold)}>
              🩸 {t("help_blood").replace("{group}", needs.bloodGroup)}
            </button>
          )}
          {needs.organ && (
            <button className="btn btn-soft" onClick={() => setOffering("organ")} disabled={Boolean(hold)}>
              🫀 {t("help_organ").replace("{organ}", needs.organType)}
            </button>
          )}
        </div>
      )}
      <button
        className="btn btn-ghost"
        style={{ width: "100%", justifyContent: "center", marginTop: 10 }}
        onClick={share}
        disabled={copied}
      >
        {copied ? t("link_copied") : `🔗 ${t("share_campaign")}`}
      </button>
      {needs.money && (
        <div className="safe">
          🔒 <span>{t("pay_safe")}</span>
        </div>
      )}
      {offering && <OfferHelpModal patient={p} kind={offering} onClose={() => setOffering(null)} />}
    </div>
  );
}