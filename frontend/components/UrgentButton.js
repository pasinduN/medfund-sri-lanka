"use client";

import Link from "next/link";
import { useDonate } from "./DonateProvider";
import { useLanguage } from "./LanguageProvider";
import { useMyPatientId } from "@/lib/ownership";

// The button on an urgent need. "Find donors" belongs to the patient's own family;
// everyone else is asked to help instead.
export default function UrgentButton({ item, buttonClass, patients }) {
  const { openDonate } = useDonate();
  const { t } = useLanguage();
  const myPatientId = useMyPatientId();

  if (item.donateId) {
    return (
      <button className={`btn ${buttonClass}`} onClick={() => openDonate(patients.find((p) => p.id === item.donateId))}>
        {item.button}
      </button>
    );
  }
  if (item.patientId && item.patientId !== myPatientId) {
    return <Link className={`btn ${buttonClass}`} href={`/patients/${item.patientId}#help`}>🩸 {t("urgent_help")}</Link>;
  }
  return <Link className={`btn ${buttonClass}`} href={item.href}>{item.button}</Link>;
}
