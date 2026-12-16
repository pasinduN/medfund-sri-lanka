"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { formatDate } from "@/lib/dates";
import { notify } from "@/lib/notificationStore";
import { medicineName } from "@/lib/pharmacy/medicineCatalog";
import { MAX_QUESTION, askQuestion, checkQuestion, deleteQuestion, useQuestions } from "@/lib/pharmacy/questionStore";

const FIRST_SHOWN = 3;

function AskForm({ medicine, pharmacy, user, openCount }) {
  const { t } = useLanguage();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const send = (e) => {
    e.preventDefault();
    const problem = checkQuestion(text, openCount);
    if (problem) return setError(t(problem).replace("{n}", openCount));
    if (!askQuestion({ medicineId: medicine.id, pharmacyId: pharmacy.id, userId: user.id, text })) return setError(t("qa_err_storage"));
    if (pharmacy.accountId) notify(pharmacy.accountId, "new_question", { medicine: medicineName(medicine) });
    setText("");
    setError("");
    setSent(true);
  };

  return (
    <form className="qa-form" onSubmit={send}>
      <label htmlFor="qa-text">{t("qa_ask_label")}</label>
      <textarea
        id="qa-text"
        rows={2}
        maxLength={MAX_QUESTION}
        value={text}
        placeholder={t("qa_ask_placeholder")}
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
      />
      <div className="qa-form-foot">
        <small className="hint">🔒 {t("qa_privacy")} · {text.length}/{MAX_QUESTION}</small>
        <button className="btn btn-blue" disabled={!text.trim()}>{t("qa_send")}</button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {sent && <p className="form-info" role="status">✓ {t("qa_sent")}</p>}
    </form>
  );
}

function QuestionItem({ question, mine }) {
  const { t, lang } = useLanguage();
  return (
    <li className="qa-item">
      <p className="qa-q">
        <span className="qa-mark q" aria-hidden="true">Q</span>
        <span>
          {question.text}
          <small>{mine ? t("qa_you") : t("qa_customer")} · {formatDate(question.date.slice(0, 10), lang)}</small>
        </span>
      </p>
      {question.status === "answered" && (
        <p className="qa-a">
          <span className="qa-mark a" aria-hidden="true">A</span>
          <span>
            {question.answer.text}
            <small>
              💊 {t("qa_by_pharmacist").replace("{name}", question.answer.by)} · {formatDate(question.answer.date.slice(0, 10), lang)}
              {question.answer.editedOn && ` · ${t("rv_edited")}`}
            </small>
          </span>
        </p>
      )}
      {mine && question.status === "open" && <p className="qa-wait">🕒 {t("qa_waiting")}</p>}
      {mine && question.status === "dismissed" && <p className="qa-wait">ℹ️ {t("qa_dismissed_note")}</p>}
      {mine && (
        <button className="linkbtn qa-del" onClick={() => deleteQuestion(question)}>{t("qa_delete")}</button>
      )}
    </li>
  );
}

// Questions and answers for one medicine at one pharmacy. Only the pharmacy answers.
// Answered questions are public without the asker's name; open ones are seen only by the asker.
export default function MedicineQA({ medicine, pharmacy }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [showAll, setShowAll] = useState(false);
  const all = useQuestions();
  const here = all.filter((q) => q.medicineId === medicine.id && q.pharmacyId === pharmacy.id);

  const mine = here.filter((q) => user && q.userId === user.id && q.status !== "deleted");
  const others = here.filter((q) => q.status === "answered" && q.userId !== user?.id);
  const list = [...mine, ...others];
  const shown = showAll ? list : list.slice(0, FIRST_SHOWN);
  // the spam limit counts open questions at this pharmacy, across all its medicines
  const openCount = user ? all.filter((q) => q.pharmacyId === pharmacy.id && q.userId === user.id && q.status === "open").length : 0;
  const isOwner = user && pharmacy.accountId === user.id;

  return (
    <section id="qa" className="panel qa-panel">
      <h3>💬 {t("qa_title")} {list.length > 0 && <span className="dr-count">{list.length}</span>}</h3>
      <p className="hint">{t("qa_intro")}</p>

      {!user && (
        <p className="qa-login">
          <Link className="btn btn-soft" href="/login">{t("qa_login")}</Link>
        </p>
      )}
      {isOwner && (
        <p className="form-info">
          {t("qa_owner_note")} <Link href="/pharmacy/questions">{t("ph_tool_questions")} →</Link>
        </p>
      )}
      {user && !isOwner && <AskForm medicine={medicine} pharmacy={pharmacy} user={user} openCount={openCount} />}

      {list.length === 0 ? (
        <p className="hint qa-none">{t("qa_none")}</p>
      ) : (
        <ul className="qa-list">
          {shown.map((q) => <QuestionItem key={`${q.id}-${q.status}`} question={q} mine={user && q.userId === user.id} />)}
        </ul>
      )}
      {!showAll && list.length > FIRST_SHOWN && (
        <button className="btn btn-soft" onClick={() => setShowAll(true)}>{t("qa_show_all").replace("{n}", list.length)}</button>
      )}
    </section>
  );
}