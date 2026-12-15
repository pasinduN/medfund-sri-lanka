"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { notify } from "@/lib/notificationStore";
import { formatDate } from "@/lib/dates";
import {
  MAX_REVIEW_LENGTH,
  addReview,
  reportReview,
  reviewableOrders,
  summarise,
  useAllReviews,
  usePharmacyReviews,
} from "@/lib/pharmacy/reviewStore";
import { StarInput, Stars } from "./Stars";

const PAGE_SIZE = 5;

function Summary({ reviews }) {
  const { t } = useLanguage();
  const { average, count, byStars } = summarise(reviews);
  if (count === 0) return <p className="hint">{t("rv_none")}</p>;
  return (
    <div className="rv-summary">
      <div className="rv-big">
        <b>{average.toFixed(1)}</b>
        <Stars value={average} />
        <small>{t("rv_count").replace("{n}", count)}</small>
      </div>
      <ul className="rv-bars">
        {[5, 4, 3, 2, 1].map((n) => (
          <li key={n}>
            <span>{n}★</span>
            <span className="rv-bar"><span style={{ width: `${(byStars[n] / count) * 100}%` }} /></span>
            <span>{byStars[n]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function WriteReview({ pharmacy, order, user }) {
  const { t, lang } = useLanguage();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!stars) {
      setError(t("rv_err_stars"));
      return;
    }
    if (!addReview({ pharmacyId: pharmacy.id, orderId: order.id, user, stars, text })) {
      setError(t("photo_err_full"));
      return;
    }
    if (pharmacy.accountId) notify(pharmacy.accountId, "new_review", { stars });
  };

  return (
    <form className="rv-write" onSubmit={handleSubmit}>
      <b>{t("rv_write_title").replace("{date}", formatDate(order.deliveredOn, lang))}</b>
      <StarInput value={stars} onChange={setStars} />
      <textarea
        rows={3}
        maxLength={MAX_REVIEW_LENGTH}
        placeholder={t("rv_text_ph")}
        aria-label={t("rv_text_ph")}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <small className="hint">{text.length}/{MAX_REVIEW_LENGTH}</small>
      {error && <div className="form-error" role="alert">{error}</div>}
      <button type="submit" className="btn btn-green">{t("rv_submit")}</button>
    </form>
  );
}

function ReviewItem({ review, user }) {
  const { t, lang } = useLanguage();
  const canReport = user && user.id !== review.userId && review.status === "shown";
  return (
    <li className="rv-item">
      <div className="rv-head">
        <Stars value={review.stars} size=".95rem" />
        <b>{review.userName}</b>
        <span className="rv-verified">✓ {t("rv_verified")}</span>
        <small>{formatDate(review.date, lang)}</small>
      </div>
      {/* plain text only: React escapes it, so a review can't inject HTML into the page */}
      {review.text && <p className="rv-text">{review.text}</p>}
      {review.reply && (
        <div className="rv-reply">
          <b>🏪 {t("rv_reply_from")}</b>
          <p>{review.reply.text}</p>
        </div>
      )}
      {canReport && (
        <button className="linkbtn rv-report" onClick={() => reportReview(review)}>⚑ {t("rv_report")}</button>
      )}
      {review.status === "reported" && <small className="rv-reported">{t("rv_reported")}</small>}
    </li>
  );
}

// The ratings and reviews block. `limit` shows just the newest few, with a link to the pharmacy page.
export default function PharmacyReviews({ pharmacy, limit }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const reviews = usePharmacyReviews(pharmacy.id);
  const allReviews = useAllReviews();
  const [shown, setShown] = useState(limit ?? PAGE_SIZE);

  // counting hidden reviews too, so a hidden review can't be written again for the same order
  const [order] = reviewableOrders(user?.id, pharmacy.id, allReviews);

  return (
    <div className="panel rv-panel">
      <h3>⭐ {t("od_reviews")}</h3>
      <Summary reviews={reviews} />
      {order && <WriteReview pharmacy={pharmacy} order={order} user={user} />}
      {!order && <p className="hint rv-rule">{t("rv_rule")}</p>}
      {reviews.length > 0 && (
        <ul className="rv-list">
          {reviews.slice(0, shown).map((r) => <ReviewItem key={r.id} review={r} user={user} />)}
        </ul>
      )}
      {reviews.length > shown &&
        (limit ? (
          <Link className="linkbtn" href={`/pharmacies/${pharmacy.id}#reviews`}>{t("rv_see_all").replace("{n}", reviews.length)}</Link>
        ) : (
          <button className="btn btn-soft" onClick={() => setShown((n) => n + PAGE_SIZE)}>{t("ms_show_more")}</button>
        ))}
    </div>
  );
}