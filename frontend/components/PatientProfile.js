"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "./LanguageProvider";
import ProgressBar from "./ProgressBar";
import CloseRequestDialog from "./CloseRequestDialog";
import DemoCloseDialog from "./DemoCloseDialog";
import ExtensionDialog from "./ExtensionDialog";
import MyPayouts from "./MyPayouts";
import { patientNeeds } from "@/lib/needs";
import { getPatient, getPatients } from "@/lib/api";
import { closeCampaign, daysLeftOf, raisedSoFar, useCampaignRecord } from "@/lib/campaignStore";
import { formatDate, todayISO } from "@/lib/dates";
import { formatRs } from "@/lib/format";
import { notify, notifyAdmins } from "@/lib/notificationStore";
import { clearHold, setHold, useHolds } from "@/lib/moderationStore";

const REVIEW_STEPS = ["step_submitted", "step_ai", "step_admin", "step_live"];

export default function PatientProfile({ user }) {
  const { lang, t } = useLanguage();
  const [record, save] = useCampaignRecord(user.id);
  const [patient, setPatient] = useState(null);
  const [asking, setAsking] = useState(false);
  const [demoClose, setDemoClose] = useState(null); // "goal" | "deadline" | null
  const [askingTime, setAskingTime] = useState(false);
  const holds = useHolds();

  const campaign = record?.campaign;
  const patientId = campaign?.patientId;

  useEffect(() => {
    if (patientId) getPatient(patientId).then(setPatient);
  }, [patientId]);

  const raised = patient && campaign ? raisedSoFar(patient, campaign) : 0;
  const goalReached = Boolean(patient && campaign && raised >= patient.need);

  // A fully funded campaign closes itself and moves to history — nobody has to press anything
  useEffect(() => {
    if (!goalReached) return;
    save(closeCampaign(record, patient, "goal"));
    setHold(patient.id, "closed", "mod_r_goal");
    notify(user.id, "goal_reached");
  }, [goalReached, record, patient, save, user.id]);

  // On the last day the campaign closes by itself and what was raised goes to the hospital
  const daysLeft = patient && campaign ? daysLeftOf(patient, campaign) : null;
  const deadlineReached = Boolean(campaign && patient && !goalReached && daysLeft <= 0);
  useEffect(() => {
    if (!deadlineReached) return;
    save(closeCampaign(record, patient, "deadline"));
    setHold(patient.id, "closed", "mod_r_deadline");
    notify(user.id, "deadline_closed", { amount: raisedSoFar(patient, record.campaign), hospital: patient.hospital });
  }, [deadlineReached, record, patient, save, user.id]);

  // one reminder a week before the end
  const endingSoon = Boolean(campaign && patient && !goalReached && daysLeft > 0 && daysLeft <= 7);
  useEffect(() => {
    if (!endingSoon || record.campaign.warned) return;
    save({ ...record, campaign: { ...record.campaign, warned: true } });
    notify(user.id, "deadline_soon", { n: daysLeft, amount: raised });
  }, [endingSoon, record, save, user.id, daysLeft, raised]);

  const date = (iso) => formatDate(iso, lang);

  if (!record || (!record.campaign && !record.application && record.history.length === 0)) {
    return (
      <div className="panel empty-state">
        <span className="glyph">🏥</span>
        <h3>{t("no_campaign_h")}</h3>
        <p>{t("no_campaign_p")}</p>
        <Link className="btn btn-blue" href="/register-patient">{t("start_campaign")}</Link>
      </div>
    );
  }

  const sendRequest = ({ reason, note }) => {
    save({ ...record, campaign: { ...campaign, status: "close_requested", request: { reason, note, date: todayISO() } } });
    setHold(campaign.patientId, "paused", "mod_r_close_requested");
    notify(user.id, "close_sent");
    notifyAdmins("close_request_admin", { name: user.name, id: user.id });
    setAsking(false);
  };
  const withdrawRequest = () => {
    save({ ...record, campaign: { ...campaign, status: "live", request: undefined } });
    clearHold(campaign.patientId);
  };
  const askForTime = ({ days, reason }) => {
    save({ ...record, campaign: { ...campaign, status: "extension_requested", extension: { days, reason, date: todayISO() } } });
    notifyAdmins("extension_request", { name: user.name, id: user.id });
    setAskingTime(false);
  };
  // demo buttons: jump to a full goal, or to the last day
  const runDemo = () => {
    const change = demoClose === "goal" ? { demoRaised: patient.need - patient.got } : { demoDeadline: true };
    setDemoClose(null);
    save({ ...record, campaign: { ...campaign, ...change } });
  };
  // demo only: a real campaign closes because real donations reached the goal, so there's nothing to undo
  const undoDemoGoal = async (closed) => {
    // campaigns closed before this button existed only saved the registration number
    const id = closed.patientId ?? (await getPatients()).find((p) => p.reg === closed.reg)?.id;
    if (!id) return;
    save({ ...record, campaign: { patientId: id, status: "live" }, history: record.history.filter((h) => h !== closed) });
    clearHold(id);
  };

  const requested = campaign?.status === "close_requested";
  const timeRequested = campaign?.status === "extension_requested";
  // a pause the patient didn't ask for came from the MedFund team
  const adminHold = !requested && patient ? holds[patient.id] : null;

  return (
    <>
      {record.application && (
        <div className="panel">
          <div className="hist-head">
            <h3>📝 {t("app_review_h")}</h3>
            <span className="status-pill paused">{t("status_review")}</span>
          </div>
          <p>
            <b>{record.application.disease}</b> · {record.application.hospital}
            {record.application.need > 0 && <> · {formatRs(record.application.need)}</>}
          </p>
          <p className="muted-sm">
            {t("tracking_no")}: <b>{record.application.reg}</b> · {t("submitted_on").replace("{date}", date(record.application.submitted))}
          </p>
          <ol className="steps">
            {REVIEW_STEPS.map((step, i) => (
              <li key={step} className={i === 0 ? "done" : i === 1 ? "now" : ""}>{t(step)}</li>
            ))}
          </ol>
        </div>
      )}

      {campaign && patient && !goalReached && (
        <div className="panel my-campaign">
          <div className="hist-head">
            <div>
              <h3>🏥 {t("my_campaign")}</h3>
              <p className="muted-sm">{patient.disease} · {patient.hospital} · {patient.reg}</p>
            </div>
            <span className={`status-pill ${requested ? "paused" : ""}`}>
              {t(requested ? "status_close_requested" : "status_live")}
            </span>
          </div>

          <div className="mc-amounts">
            <b>{formatRs(raised)}</b>
            <span>{t("of_goal").replace("{goal}", formatRs(patient.need))}</span>
          </div>
          <ProgressBar percent={Math.min(100, (raised / patient.need) * 100)} />
          <p className="muted-sm" style={{ marginTop: 8 }}>
            {Math.round((raised / patient.need) * 100)}% · {t("days_left").replace("{n}", daysLeft)}
            {campaign.extraDays > 0 && <> · {t("ext_given").replace("{n}", campaign.extraDays)}</>}
          </p>

          {patientNeeds(patient).money && (
            <MyPayouts patient={patient} campaign={campaign} user={user} locked={requested || Boolean(adminHold)} />
          )}

          {endingSoon && (
            <div className="form-info hold-info" style={{ marginTop: 14 }}>
              ⏳ {t("deadline_soon_box").replace("{n}", daysLeft).replace("{amount}", formatRs(raised)).replace("{hospital}", patient.hospital)}
            </div>
          )}

          {timeRequested && (
            <div className="form-info" style={{ marginTop: 14 }}>
              ⏳ {t("ext_waiting").replace("{n}", campaign.extension.days)}
            </div>
          )}

          {requested && (
            <div className="form-info" style={{ marginTop: 14 }}>
              {t("close_sent").replace("{date}", date(campaign.request.date))} ({t(campaign.request.reason)}). {t("close_sent_next")}
            </div>
          )}

          {adminHold && (
            <div className="form-info hold-info" style={{ marginTop: 14 }}>
              ⏸ {t("note_admin_paused").replace("{reason}", t(adminHold.reason))}
            </div>
          )}

          <div className="dc-actions">
            <Link className="btn btn-blue" href={`/patients/${patient.id}`}>{t("view_public")}</Link>
            {requested ? (
              <button className="btn btn-soft" onClick={withdrawRequest}>{t("close_withdraw")}</button>
            ) : (
              <button className="btn btn-line-red" onClick={() => setAsking(true)}>{t("close_request")}</button>
            )}
            {/* more time can be asked for once */}
            {!requested && !timeRequested && !campaign.extensionAsked && (
              <button className="btn btn-soft" onClick={() => setAskingTime(true)}>⏳ {t("ext_btn")}</button>
            )}
          </div>
          <p className="muted-sm" style={{ marginTop: 12 }}>ℹ️ {t("auto_close_note")}</p>

          <div className="demo-box">
            <p><b>🧪 {t("demo_title")}</b>: {t("demo_close_hint")}</p>
            <div className="form-actions">
              <button className="btn btn-soft" onClick={() => setDemoClose("goal")}>{t("demo_goal_btn")}</button>
              <button className="btn btn-soft" onClick={() => setDemoClose("deadline")}>{t("demo_deadline_btn")}</button>
            </div>
          </div>
        </div>
      )}

      {!campaign && !record.application && (
        <div className="panel empty-state">
          <h3>{t("no_live_h")}</h3>
          <p>{t("no_live_p")}</p>
          <Link className="btn btn-blue" href="/register-patient">{t("start_campaign")}</Link>
        </div>
      )}

      {record.history.length > 0 && (
        <div className="panel">
          <h3>📁 {t("past_campaigns")}</h3>
          <ul className="hist">
            {record.history.map((h, i) => (
              <li key={h.reg}>
                <span className="hico organ">{h.reason === "goal" ? "🎉" : h.reason === "admin" ? "⛔" : h.reason === "deadline" ? "⏳" : "📁"}</span>
                <div>
                  <b>{h.title}</b>
                  <small>
                    {h.hospital} · {formatRs(h.got)} / {formatRs(h.need)} · {t("closed_on").replace("{date}", date(h.closedOn))}
                  </small>
                  {h.paidEarlier > 0 && <small className="paid-line">💳 {t("paid_earlier").replace("{amount}", formatRs(h.paidEarlier))}</small>}
                  {h.got - (h.paidEarlier ?? 0) > 0 && (
                    <small className="paid-line">🏥 {t("paid_to").replace("{amount}", formatRs(h.got - (h.paidEarlier ?? 0))).replace("{hospital}", h.hospital)}</small>
                  )}
                </div>
                <span className="status-pill">
                  {t(h.reason === "goal" ? "closed_goal" : h.reason === "admin" ? "closed_admin" : h.reason === "deadline" ? "closed_deadline" : "closed_request")}
                </span>
                {/* older entries have no demo flag; in this demo only the button can reach a goal */}
                {(h.reason === "goal" || h.reason === "deadline") && h.demo !== false && i === 0 && !campaign && (
                  <button className="btn btn-soft demo-undo" onClick={() => undoDemoGoal(h)}>↩ {t("demo_goal_undo")}</button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {asking && <CloseRequestDialog onSend={sendRequest} onCancel={() => setAsking(false)} />}
      {askingTime && <ExtensionDialog onSend={askForTime} onCancel={() => setAskingTime(false)} />}
      {demoClose && patient && (
        <DemoCloseDialog
          title={demoClose === "goal" ? `🎉 ${t("goal_dlg_h")}` : `⏳ ${t("dl_dlg_h")}`}
          intro={t(demoClose === "goal" ? "goal_dlg_p" : "dl_dlg_p").replace("{name}", patient.name)}
          points={
            demoClose === "goal"
              ? [t("goal_dlg_1"), t("goal_dlg_2"), t("goal_dlg_3")]
              : [t("goal_dlg_1"), t("goal_dlg_2"), t("dl_dlg_3").replace("{amount}", formatRs(raised)).replace("{hospital}", patient.hospital)]
          }
          confirmLabel={t(demoClose === "goal" ? "goal_dlg_yes" : "dl_dlg_yes")}
          onConfirm={runDemo}
          onCancel={() => setDemoClose(null)}
        />
      )}
    </>
  );
}