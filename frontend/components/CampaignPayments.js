"use client";

import { useLanguage } from "./LanguageProvider";
import { formatDate } from "@/lib/dates";
import { formatRs } from "@/lib/format";
import { usePayouts } from "@/lib/payoutStore";

// On the public campaign page: every rupee already released, so donors can see where it went
export default function CampaignPayments({ patientId }) {
  const { t, lang } = useLanguage();
  const paid = usePayouts().filter((p) => p.patientId === patientId && ["approved", "given", "settled"].includes(p.status));
  if (paid.length === 0) return null;

  return (
    <div className="panel">
      <h3>💳 {t("cp_h")}</h3>
      <p>{t("cp_p")}</p>
      <ul className="hist pay-list">
        {paid.map((p) => (
          <li key={p.id}>
            <span className="hico">{p.payTo === "pharmacy" ? "💊" : "🏥"}</span>
            <div>
              <b>
                {p.payTo === "pharmacy"
                  ? t("cp_line_pharmacy").replace("{amount}", formatRs(p.amount))
                  : t("cp_line").replace("{amount}", formatRs(p.amount)).replace("{place}", p.hospital)}
              </b>
              <small>{t(p.reason)} · {formatDate((p.decidedOn ?? p.date).slice(0, 10), lang)}</small>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
