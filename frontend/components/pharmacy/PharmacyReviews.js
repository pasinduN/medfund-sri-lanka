"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { notify } from "@/lib/notificationStore";
import { formatDate } from "@/lib/dates";
import {
  LOW_RATING,
  MAX_REVIEW_LENGTH,
  REPORT_REASONS,
  addReview,
  checkReview,
  deleteReview,
  editReview,
  hasReported,
  reportReview,
  reviewableOrders,
  summarise,
  undoReport,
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

// Used both for a new review and for changing your own. `onSave` returns false if it couldn't be saved.
function ReviewForm({ title, initial, onSave, onCancel }) {
  const { t } = useLanguage();
  const [stars, setStars] = useState(initial?.stars ?? 0);
  const [text, setText] = useState(initial?.text ?? "");
  const [error, setError] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    const problem = checkReview(stars, text);
    if (problem) {
      setError(t(problem));
      return;
    }
    if (onSave({ stars, text }) === false) setError(t("photo_err_full"));
  };

  return (
    <form className="rv-write" onSubmit={handleSubmit}>
      <b>{title}</b>
      <StarInput value={stars} onChange={setStars} />
      <textarea
        rows={3}
        maxLength={MAX_REVIEW_LENGTH}
        placeholder={t(stars && stars <= LOW_RATING ? "rv_text_ph_low" : "rv_text_ph")}
        aria-label={t("rv_text_ph")}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <small className="hint">{text.length}/{MAX_REVIEW_LENGTH}</small>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="rv-actions">
        <button type="submit" className="btn btn-green">{t(initial ? "rv_save_edit" : "rv_submit")}</button>
        {onCancel && <button type="button" className="btn btn-soft" onClick={onCancel}>{t("st_cancel")}</button>}
      </div>
    </form>
  );
}

function ReportControl({ review, user }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0]);

  if (hasReported(review, user.id)) {
    return (
      <small className="rv-reported">
        ⚑ {t("rv_reported")}{" "}
        <button className="linkbtn" onClick={() => undoReport(review, user.id)}>{t("rv_undo_report")}</button>
      </small>
    );
  }
  if (!open) {
    return <button className="linkbtn rv-report" onClick={() => setOpen(true)}>⚑ {t("rv_report")}</button>;
  }
  return (
    <div className="rv-report-form">
      <select aria-label={t("rv_report_why")} value={reason} onChange={(e) => setReason(e.target.value)}>
        {REPORT_REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}
      </select>
      <button className="btn btn-soft" onClick={() => { reportReview(review, user.id, reason); setOpen(false); }}>{t("rv_report_send")}</button>
      <button className="linkbtn" onClick={() => setOpen(false)}>{t("st_cancel")}</button>
    </div>
  );
}

function ReviewItem({ review, user }) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState(false);
  const mine = user && user.id === review.userId;

  if (editing) {
    return (
      <li className="rv-item">
        <ReviewForm
          title={t("rv_edit_title")}
          initial={review}
          onSave={(changes) => {
            const ok = editReview(review, changes);
            if (ok) setEditing(false);
            return ok;
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  return (
    <li className="rv-item">
      <div className="rv-head">
        <Stars value={review.stars} size=".95rem" />
        <b>{review.userName}</b>
        <span className="rv-verified">✓ {t("rv_verified")}</span>
        <small>
          {formatDate(review.date, lang)}
          {review.editedOn && ` · ${t("rv_edited")}`}
        </small>
      </div>
      {/* plain text only: React escapes it, so a review can't inject HTML into the page */}
      {review.text && <p className="rv-text">{review.text}</p>}
      {review.reply && (
        <div className="rv-reply">
          <b>🏪 {t("rv_reply_from")}</b>
          <p>{review.reply.text}</p>
        </div>
      )}
      {mine && (
        <div className="rv-own">
          <button className="linkbtn" onClick={() => setEditing(true)}>✏️ {t("rv_edit")}</button>
          <button
            className="linkbtn rv-delete"
            onClick={() => window.confirm(t("rv_delete_confirm")) && deleteReview(review)}
          >
            🗑 {t("rv_delete")}
          </button>
        </div>
      )}
      {user && !mine && <ReportControl review={review} user={user} />}
    </li>
  );
}

// The ratings and reviews block. `limit` shows just the newest few, with a link to the pharmacy page.
export default function PharmacyReviews({ pharmacy, limit }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const reviews = usePharmacyReviews(pharmacy.id);
  const allReviews = useAllReviews();
  const [shown, setShown] = useState(limit ?? PAGE_SIZE);

  const [order] = reviewableOrders(user?.id, pharmacy.id, allReviews);

  const write = ({ stars, text }) => {
    const ok = addReview({ pharmacyId: pharmacy.id, orderId: order.id, user, stars, text });
    if (ok && pharmacy.accountId) notify(pharmacy.accountId, "new_review", { stars });
    return ok;
  };

  return (
    <div className="panel rv-panel">
      <h3>⭐ {t("od_reviews")}</h3>
      <Summary reviews={reviews} />
      {order ? (
        <ReviewForm key={order.id} title={t("rv_write_title").replace("{date}", formatDate(order.deliveredOn, lang))} onSave={write} />
      ) : (
        <p className="hint rv-rule">{t("rv_rule")}</p>
      )}
      {reviews.length > 0 && (
        <ul className="rv-list">
          {reviews.slice(0, shown).map((r) => <ReviewItem key={`${r.id}-${r.editedOn ?? ""}`} review={r} user={user} />)}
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