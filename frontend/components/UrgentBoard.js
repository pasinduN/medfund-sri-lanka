"use client";

import UrgentButton from "./UrgentButton";
import { useLanguage } from "./LanguageProvider";

function UrgentItem({ item, buttonClass, patients }) {
  return (
    <div className="uitem">
      <span className="uic">{item.icon}</span>
      <div className="utx">
        <b>{item.title}</b> {item.text}
        <span className="uw">⏱ {item.when}</span>
      </div>
      <UrgentButton item={item} buttonClass={buttonClass} patients={patients} />
    </div>
  );
}

export default function UrgentBoard({ needs, donors, patients }) {
  const { t } = useLanguage();

  return (
    <div className="uboard">
      <div className="ucol need">
        <div className="uhead">{t("uneed_h")} <span>{t("uneed_sub")}</span></div>
        {needs.map((item) => (
          <UrgentItem key={item.title} item={item} buttonClass="btn-blue" patients={patients} />
        ))}
      </div>
      <div className="ucol give">
        <div className="uhead">{t("ugive_h")} <span>{t("ugive_sub")}</span></div>
        {donors.map((item) => (
          <UrgentItem key={item.title} item={item} buttonClass="btn-green" patients={patients} />
        ))}
      </div>
    </div>
  );
}