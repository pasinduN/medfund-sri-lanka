"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { notify } from "@/lib/notificationStore";
import { formatDate } from "@/lib/dates";
import { canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { MAX_REVIEW_LENGTH, replyToReview, summarise, usePharmacyReviews } from "@/lib/pharmacy/reviewStore";
import { Stars } from "./Stars";

function ReplyBox({ review }) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(!review.reply);
  const [text, setText] = useState(review.reply?.text ?? "");

  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    replyToReview(review, text);
    if (review.userId) notify(review.userId, "review_reply", { pharmacyId: review.pharmacyId });
    setEditing(false);
  };

  if (!editing) {
    return (
      <div className="rv-reply">
        <b>🏪 {t("rv_your_reply")}</b>
        <p>{review.reply.text}</p>
        <button className="linkbtn" onClick={() => setEditing(true)}>✏️ {t("rv_edit_reply")}</button>
      </div>
    );
  }
  return (
    <form className="rv-reply-form" onSubmit={send}>
      <textarea
        rows={2}
        maxLength={MAX_REVIEW_LENGTH}
        placeholder={t("rv_reply_ph")}
        aria-label={t("rv_reply_ph")}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="btn btn-blue">{t("rv_reply_btn")}</button>
    </form>
  );
}

export default function PharmacyReviewManager() {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  const reviews = usePharmacyReviews(pharmacy?.id);
  const { average, count } = summarise(reviews);

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 260 }} />;
  else if (!canSell(pharmacy)) body = <div className="panel"><p>{t("st_locked")}</p></div>;
  else if (count === 0) body = <div className="panel"><p>{t("rv_none_yet_shop")}</p></div>;
  else {
    body = (
      <>
        <div className="panel rv-shop-summary">
          <b>{average.toFixed(1)}</b> <Stars value={average} /> <span>{t("rv_count").replace("{n}", count)}</span>
          <p className="hint">{t("rv_reply_tip")}</p>
        </div>
        <ul className="panel rv-list">
          {reviews.map((r) => (
            <li key={r.id} className="rv-item">
              <div className="rv-head">
                <Stars value={r.stars} size=".95rem" />
                <b>{r.userName}</b>
                <small>{formatDate(r.date, lang)}</small>
              </div>
              {r.text && <p className="rv-text">{r.text}</p>}
              <ReplyBox key={r.reply?.date ?? "new"} review={r} />
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>⭐ {t("ph_tool_reviews")}</h2></div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      {body}
    </div>
  );
}