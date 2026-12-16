"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { formatDate } from "@/lib/dates";
import { notify } from "@/lib/notificationStore";
import { canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { getMedicine, medicineName } from "@/lib/pharmacy/medicineCatalog";
import { MAX_ANSWER, answerQuestion, dismissQuestion, reopenQuestion, useQuestions } from "@/lib/pharmacy/questionStore";

const TABS = [
  { id: "open", statuses: ["open"] },
  { id: "answered", statuses: ["answered"] },
  { id: "dismissed", statuses: ["dismissed"] },
];

function AnswerForm({ question, pharmacy, onDone }) {
  const { t } = useLanguage();
  const [text, setText] = useState(question.answer?.text ?? "");
  const [error, setError] = useState("");

  const send = (e) => {
    e.preventDefault();
    if (text.trim().length < 2) return setError(t("qa_err_answer"));
    if (!answerQuestion(question, text, pharmacy.pharmacistName)) return setError(t("qa_err_storage"));
    // tell the customer only the first time, not on every edit
    if (!question.answer) {
      const medicine = getMedicine(question.medicineId);
      notify(question.userId, "question_answered", {
        medicine: medicine ? medicineName(medicine) : "",
        medicineId: question.medicineId,
        pharmacyId: question.pharmacyId,
      });
    }
    onDone?.();
  };

  return (
    <form className="qa-form" onSubmit={send}>
      <textarea
        rows={3}
        maxLength={MAX_ANSWER}
        value={text}
        aria-label={t("qa_your_answer")}
        placeholder={t("qa_your_answer")}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="qa-form-foot">
        <small className="hint">{t("qa_answer_public").replace("{name}", pharmacy.pharmacistName)} · {text.length}/{MAX_ANSWER}</small>
        <span className="po-actions">
          {onDone && question.answer && <button type="button" className="linkbtn" onClick={onDone}>{t("st_cancel")}</button>}
          <button className="btn btn-green" disabled={!text.trim()}>{t(question.answer ? "qa_save_answer" : "qa_send_answer")}</button>
        </span>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}

function QuestionCard({ question, pharmacy }) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState(false);
  const medicine = getMedicine(question.medicineId);

  return (
    <li className="panel pq-card">
      <div className="pq-head">
        {medicine && (
          <Link href={`/medicines/${medicine.id}/${pharmacy.id}#qa`}>💊 {medicineName(medicine)}</Link>
        )}
        <small>{formatDate(question.date.slice(0, 10), lang)}</small>
      </div>
      <p className="qa-q">
        <span className="qa-mark q" aria-hidden="true">Q</span>
        <span>{question.text}</span>
      </p>

      {question.status === "open" && (
        <>
          <AnswerForm question={question} pharmacy={pharmacy} />
          <button className="linkbtn pq-dismiss" onClick={() => dismissQuestion(question)}>{t("qa_dismiss")}</button>
        </>
      )}

      {question.status === "answered" &&
        (editing ? (
          <AnswerForm question={question} pharmacy={pharmacy} onDone={() => setEditing(false)} />
        ) : (
          <>
            <p className="qa-a">
              <span className="qa-mark a" aria-hidden="true">A</span>
              <span>{question.answer.text}</span>
            </p>
            <button className="linkbtn" onClick={() => setEditing(true)}>✏️ {t("qa_edit_answer")}</button>
          </>
        ))}

      {question.status === "dismissed" && (
        <button className="btn btn-soft" onClick={() => reopenQuestion(question)}>↩ {t("qa_reopen")}</button>
      )}
    </li>
  );
}

export default function PharmacyQuestions() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  const questions = useQuestions().filter((q) => q.pharmacyId === pharmacy?.id);
  const [tab, setTab] = useState("open");

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 300 }} />;
  else if (!canSell(pharmacy)) body = <div className="panel"><p>{t("st_locked")}</p></div>;
  else {
    const current = TABS.find((x) => x.id === tab);
    const shown = questions.filter((q) => current.statuses.includes(q.status));
    body = (
      <>
        <p className="hint">{t("pq_intro")}</p>
        <div className="authtabs admin-tabs" role="tablist">
          {TABS.map((x) => {
            const count = questions.filter((q) => x.statuses.includes(q.status)).length;
            return (
              <button key={x.id} role="tab" aria-selected={tab === x.id} className={tab === x.id ? "on" : ""} onClick={() => setTab(x.id)}>
                {t(`pq_tab_${x.id}`)} {count > 0 && <span className="dr-count">{count}</span>}
              </button>
            );
          })}
        </div>
        {shown.length === 0 ? (
          <div className="panel po-empty"><p>{t(`pq_none_${tab}`)}</p></div>
        ) : (
          <ul className="po-list">
            {/* oldest waiting question first, so nobody is left behind */}
            {(tab === "open" ? [...shown].reverse() : shown).map((q) => (
              <QuestionCard key={`${q.id}-${q.status}`} question={q} pharmacy={pharmacy} />
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>💬 {t("ph_tool_questions")}</h2></div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      {body}
    </div>
  );
}