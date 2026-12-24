"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import ProgressBar from "./ProgressBar";
import { useDonate } from "./DonateProvider";
import { useLanguage } from "./LanguageProvider";
import PatientPhoto from "./PatientPhoto";
import { formatRs, percentRaised } from "@/lib/format";
import { useHolds } from "@/lib/moderationStore";
import { useExtraDays } from "@/lib/campaignStore";

export default function PatientCard({ patient: p }) {
  const router = useRouter();
  const { openDonate } = useDonate();
  const { t } = useLanguage();
  const hold = useHolds()[p.id];
  const extraDays = useExtraDays(p.id);

  let tag = t("days_left").replace("{n}", p.days + extraDays);
  if (p.closed) tag = `✓ ${t("completed")}`;
  else if (hold) tag = `⏸ ${t("paused_tag")}`;
  else if (p.urgent) tag = `⚡ ${t("urgent")} · ${tag}`;

  return (
    <article className="pcard" onClick={() => router.push(`/patients/${p.id}`)}>
      <PatientPhoto patient={p} className="photo">
        <span className={`tag ${p.urgent ? "urgent" : ""}`}>{tag}</span>
      </PatientPhoto>
      <div className="pbody">
        <div className="pname">
          {p.name} <span className="vbadge">{t("verified")}</span>
        </div>
        <div className="pmeta">
          <b>{p.disease}</b> · {p.hospital}
        </div>
        <ProgressBar percent={percentRaised(p)} />
        <div className="amts">
          <span><b>{formatRs(p.got)}</b> {t("raised")}</span>
          <span>{t("of_")} {formatRs(p.need)}</span>
        </div>

        {p.closed ? (
          <Link className="btn btn-ghost" href={`/patients/${p.id}`} onClick={(e) => e.stopPropagation()}>
            {t("view_story")}
          </Link>
        ) : (
          <button
            className="btn btn-green"
            onClick={(e) => {
              e.stopPropagation();
              openDonate(p);
            }}
          >
            {t("donate")}
          </button>
        )}
      </div>
    </article>
  );
}