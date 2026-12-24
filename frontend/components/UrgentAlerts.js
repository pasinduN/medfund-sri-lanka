"use client";

import UrgentButton from "./UrgentButton";
import { useLanguage } from "./LanguageProvider";

function Alert({ item, type, patients }) {
  const { t } = useLanguage();
  const isNeed = type === "need";
  const buttonClass = isNeed ? "btn-blue" : "btn-green";

  return (
    <div className={`alert ${type}`}>
      <span className="pill">{t(isNeed ? "pill_need" : "pill_give")}</span>
      <span>
        {item.icon} <b>{item.title}</b> {item.text}
      </span>
      <span className="when" style={isNeed ? undefined : { color: "var(--green)" }}>⏱ {item.when}</span>
      <UrgentButton item={item} buttonClass={buttonClass} patients={patients} />
    </div>
  );
}

export default function UrgentAlerts({ needs, donors, patients }) {
  return (
    <div className="alerts">
      {needs.map((item) => <Alert key={item.title} item={item} type="need" patients={patients} />)}
      {donors.map((item) => <Alert key={item.title} item={item} type="give" patients={patients} />)}
    </div>
  );
}