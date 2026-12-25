"use client";

import { useEffect, useReducer, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "./LanguageProvider";
import { useAuth } from "./AuthProvider";
import AdminCaseDetails from "./AdminCaseDetails";
import AdminPayouts from "./AdminPayouts";
import AdminReviewQueue from "./AdminReviewQueue";
import AdminActionDialog from "./AdminActionDialog";
import AdminPharmacies from "./pharmacy/AdminPharmacies";
import ProgressBar from "./ProgressBar";
import { allAccounts } from "@/lib/demoAuth";
import { closeCampaign, daysLeftOf, raisedSoFar, readCampaignRecord, saveRecord as saveCampaign } from "@/lib/campaignStore";
import { readDonorRecord, saveDonor } from "@/lib/donorStore";
import { clearHold, setHold, useHolds } from "@/lib/moderationStore";
import { notify } from "@/lib/notificationStore";
import { usePharmacies } from "@/lib/pharmacy/pharmacyStore";
import { useReportedReviews } from "@/lib/pharmacy/reviewStore";
import { useCatalogRequests } from "@/lib/pharmacy/catalogRequests";
import { formatDate, todayISO } from "@/lib/dates";
import { formatRs } from "@/lib/format";
import { updateOffer, useOffers } from "@/lib/offerStore";

const noSubscribe = () => () => {};
const TABS = ["patients", "donors", "pharmacies"];

// Kept vague on purpose: the donor's notification never names a disease
const DONOR_REMOVE_REASONS = ["donor_r_fake", "donor_r_medical", "donor_r_other"];

// Admin screens stay in English: they are used by the MedFund team, not the public.
// Anything the patient or donor sees (reasons, notifications) still goes through i18n.
export default function AdminDashboard({ applications, patients }) {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const holds = useHolds();
  const pharmacies = usePharmacies();
  const reportedReviews = useReportedReviews();
  const catalogRequests = useCatalogRequests().filter((r) => r.status === "open");
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  // the tab lives in the address (?tab=donors), so a notification can open the right one
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("tab");
  const tab = TABS.includes(asked) ? asked : "patients";
  const setTab = (name) => router.replace(`/admin?tab=${name}`, { scroll: false });
  const focus = params.get("focus");

  // a notification can point at one card: scroll to it and light it up for a few seconds
  useEffect(() => {
    if (!mounted || !focus) return;
    let tries = 0;
    let timer;
    let fade;
    const find = () => {
      const key = CSS.escape(focus);
      const card = document.querySelector(`[data-focus="${key}"], [data-focus-name="${key}"]`);
      if (!card) {
        // lists from the demo stores can appear a moment later; give up after about a second
        if (++tries < 10) timer = setTimeout(find, 100);
        return;
      }
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.remove("focus-flash");
      void card.offsetWidth; // restart the animation if the same card is opened twice
      card.classList.add("focus-flash");
      fade = setTimeout(() => card.classList.remove("focus-flash"), 3300);
      // drop ?focus= so opening the same notification again works too
      router.replace(`/admin?tab=${tab}`, { scroll: false });
    };
    find();
    return () => clearTimeout(timer);
  }, [mounted, focus, tab, router]);
  const [dialog, setDialog] = useState(null);
  // organ offers never go straight to the family: the team checks them and passes them to the hospital
  const organOffers = useOffers().filter((o) => o.kind === "organ" && o.status === "new");
  // the demo stores are read directly below, so bump this after each action to redraw
  const [, refresh] = useReducer((n) => n + 1, 0);

  if (!mounted) return <div className="panel profile-loading" aria-busy="true" />;

  if (user?.role !== "admin") {
    return (
      <div className="panel empty-state">
        <span className="glyph">🛡</span>
        <h3>Admins only</h3>
        <p>Log in with an admin account to review campaigns and donors.</p>
        <Link className="btn btn-blue" href="/login">{t("nav_login")}</Link>
      </div>
    );
  }

  const accounts = allAccounts();
  const campaignOf = (a) => readCampaignRecord(a.id);
  const ownerOf = (patientId) => accounts.find((a) => campaignOf(a)?.campaign?.patientId === patientId);
  const patientById = (id) => patients.find((p) => p.id === id);

  // Applications people sent from the form (on this browser) come first, then the samples
  const userApplications = accounts
    .map((account) => ({ account, app: campaignOf(account)?.application, record: campaignOf(account) }))
    .filter(({ app, record }) => app && !record.campaign)
    .map(({ account, app }) => ({
      id: app.reg,
      name: app.name || account.name,
      disease: app.disease,
      hospital: app.hospital,
      district: app.district || "—",
      need: app.need,
      needs: app.needs,
      urgent: app.urgent,
      submitted: formatDate(app.submitted, lang),
      photos: app.photos,
      documents: app.documents ?? [],
      // demo only: the AI document check runs on the server once the backend exists
      checks: { stamp: "pass", signature: "pass", duplicate: "pass", edits: "pass" },
    }));
  const queue = [...userApplications, ...applications];

  const closeRequests = accounts
    .map((account) => ({ account, record: campaignOf(account) }))
    .filter(({ record }) => record?.campaign?.status === "close_requested");

  const extensionRequests = accounts
    .map((account) => ({ account, record: campaignOf(account) }))
    .filter(({ record }) => record?.campaign?.status === "extension_requested");

  const liveCampaigns = patients.filter((p) => !p.closed && holds[p.id]?.status !== "closed");

  const donorAccounts = accounts
    .map((account) => ({ account, record: readDonorRecord(account.id) }))
    .filter(({ record }) => record && record.status !== "unregistered" && record.status !== "removed");
  const removedDonors = accounts
    .map((account) => ({ account, record: readDonorRecord(account.id) }))
    .filter(({ record }) => record?.status === "removed");
  const newDonors = donorAccounts.filter(({ record }) => record.verified === false);
  const newPharmacies = pharmacies.filter((p) => p.status === "pending");
  // everything waiting in the Pharmacies tab
  const pharmacyTasks = newPharmacies.length + catalogRequests.length + reportedReviews.length;

  // ---------- campaign actions ----------
  // TODO: PATCH /api/admin/campaigns/{id} — the backend also records which admin did it, for the audit log

  const approveClose = ({ account, record }) => {
    const p = patientById(record.campaign.patientId);
    saveCampaign(account.id, closeCampaign(record, p, "request"));
    setHold(p.id, "closed", "mod_r_request");
    notify(account.id, "close_approved");
    refresh();
  };

  const keepOpen = ({ account, record }) => {
    saveCampaign(account.id, { ...record, campaign: { ...record.campaign, status: "live", request: undefined } });
    clearHold(record.campaign.patientId);
    notify(account.id, "close_rejected");
    refresh();
  };

  // more time can be given once; either way the button disappears for that campaign
  const answerExtension = ({ account, record }, yes) => {
    const { campaign } = record;
    const days = campaign.extension.days;
    saveCampaign(account.id, {
      ...record,
      campaign: { ...campaign, status: "live", extension: undefined, extensionAsked: true, extraDays: (campaign.extraDays ?? 0) + (yes ? days : 0) },
    });
    notify(account.id, yes ? "extension_approved" : "extension_rejected", { n: days });
    refresh();
  };

  const pause = (p, reason) => {
    setHold(p.id, "paused", reason);
    notify(ownerOf(p.id)?.id, "admin_paused", { reason });
    setDialog(null);
  };

  const resume = (p) => {
    clearHold(p.id);
    notify(ownerOf(p.id)?.id, "admin_resumed");
  };

  const closeByAdmin = (p, reason) => {
    const owner = ownerOf(p.id);
    if (owner) {
      saveCampaign(owner.id, closeCampaign(campaignOf(owner), p, "admin"));
      notify(owner.id, "admin_closed", { reason });
    }
    setHold(p.id, "closed", reason);
    setDialog(null);
  };

  // ---------- donor actions ----------

  const updateDonor = (account, record, changes, noteType, params) => {
    saveDonor(account.id, { ...record, ...changes });
    notify(account.id, noteType, params);
    refresh();
  };

  // The record is kept (not deleted) so the same person can't simply sign up again,
  // and so a mistake can be undone. TODO: the backend also keeps an audit log entry.
  const removeDonor = ({ account, record }, reason) => {
    updateDonor(account, record, { status: "removed", removedReason: reason, removedOn: todayISO() }, "donor_removed", { reason });
    setDialog(null);
  };

  const stats = [
    ["Applications waiting", queue.length],
    ["Close requests", closeRequests.length],
    ["Campaigns on hold", Object.values(holds).filter((h) => h.status === "paused").length],
    ["Donors to verify", newDonors.length],
    ["Pharmacies to verify", newPharmacies.length],
    ["Reviews to check", reportedReviews.length],
  ];

  return (
    <>
      <div className="admin-stats">
        {stats.map(([label, value]) => (
          <div className="fact" key={label}><span>{label}</span><b>{value}</b></div>
        ))}
      </div>

      <div className="authtabs admin-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "patients"} className={tab === "patients" ? "on" : ""} onClick={() => setTab("patients")}>
          🏥 Patients {closeRequests.length + queue.length > 0 && <span className="dr-count">{closeRequests.length + queue.length}</span>}
        </button>
        <button role="tab" aria-selected={tab === "donors"} className={tab === "donors" ? "on" : ""} onClick={() => setTab("donors")}>
          🩸 Donors {newDonors.length > 0 && <span className="dr-count">{newDonors.length}</span>}
        </button>
        <button role="tab" aria-selected={tab === "pharmacies"} className={tab === "pharmacies" ? "on" : ""} onClick={() => setTab("pharmacies")}>
          🏪 Pharmacies {pharmacyTasks > 0 && <span className="dr-count">{pharmacyTasks}</span>}
        </button>
      </div>

      {tab === "patients" && (
        <>
          <AdminPayouts patientById={patientById} accounts={accounts} />

          <div className="sec-head" data-focus="organ-offers"><h2>Organ offers</h2></div>
          {organOffers.length === 0 && <p className="muted-sm admin-empty">No organ offers waiting.</p>}
          {organOffers.map((o) => (
            <div className="review" key={o.id} data-focus={`organ-${o.id}`}>
              <div>
                <div className="pname">
                  🫀 {o.organType} for {o.patientName}
                  <span className="status-pill paused">{o.direction === "to_patient" ? "Donor offered" : "Family asked a pledged donor"}</span>
                </div>
                <div className="pmeta">
                  <b>{o.donor.name}</b> · 🩸 {o.donor.bloodGroup || "—"} · 📍 {o.donor.district || "—"}
                  {o.donor.phone && <> · 📞 {o.donor.phone}</>}
                  {o.donor.guest && " · no account"}
                </div>
                <div className="pmeta">Check the donor, then pass the details to the hospital&apos;s transplant team. Never share them with the family.</div>
              </div>
              <div className="actions">
                <button className="btn btn-green" onClick={() => updateOffer(o.id, { status: "referred" })}>Sent to hospital</button>
                <button className="btn btn-ghost" onClick={() => updateOffer(o.id, { status: "dismissed" })}>Not suitable</button>
              </div>
            </div>
          ))}

          <div className="sec-head"><h2>More time requests</h2></div>
          {extensionRequests.length === 0 && <p className="muted-sm admin-empty">No one is asking for more time.</p>}
          {extensionRequests.map((item) => {
            const p = patientById(item.record.campaign.patientId);
            const { extension } = item.record.campaign;
            return (
              <div className="review" key={item.account.id} data-focus={`ext-${item.account.id}`}>
                <div>
                  <div className="pname">{p.name} <span className="status-pill paused">+{extension.days} days</span></div>
                  <div className="pmeta"><b>{p.disease}</b> · {p.hospital} · {daysLeftOf(p, item.record.campaign)} days left now</div>
                  <div className="pmeta">Asked by {item.account.name} on {formatDate(extension.date, lang)}</div>
                  <div className="pmeta">“{extension.reason}”</div>
                  <div className="pmeta">Check the new treatment date with the hospital before saying yes. Only one extension per campaign.</div>
                  <AdminCaseDetails patient={p} account={item.account} campaign={item.record.campaign} />
                </div>
                <div className="actions">
                  <button className="btn btn-green" onClick={() => answerExtension(item, true)}>Give {extension.days} more days</button>
                  <button className="btn btn-ghost" onClick={() => answerExtension(item, false)}>Say no</button>
                </div>
              </div>
            );
          })}

          <div className="sec-head"><h2>Close requests</h2></div>
          {closeRequests.length === 0 && <p className="muted-sm admin-empty">No close requests right now.</p>}
          {closeRequests.map((item) => {
            const p = patientById(item.record.campaign.patientId);
            const { request } = item.record.campaign;
            return (
              <div className="review" key={item.account.id} data-focus={`close-${item.account.id}`} data-focus-name={`close-name:${item.account.name}`}>
                <div>
                  <div className="pname">{p.name}</div>
                  <div className="pmeta"><b>{p.disease}</b> · {p.hospital} · {formatRs(raisedSoFar(p, item.record.campaign))} of {formatRs(p.need)}</div>
                  <div className="pmeta">Asked by {item.account.name} on {formatDate(request.date, lang)} · <b>{t(request.reason)}</b></div>
                  {request.note && <div className="pmeta">“{request.note}”</div>}
                  <AdminCaseDetails patient={p} account={item.account} campaign={item.record.campaign} />
                </div>
                <div className="actions">
                  <button className="btn btn-red" onClick={() => approveClose(item)}>Approve close</button>
                  <button className="btn btn-ghost" onClick={() => keepOpen(item)}>Keep open</button>
                </div>
              </div>
            );
          })}

          <div className="sec-head"><h2>Live campaigns</h2></div>
          {liveCampaigns.map((p) => {
            const hold = holds[p.id];
            return (
              <div className="review" key={p.id}>
                <div>
                  <div className="pname">
                    {p.name}
                    {hold && <span className="status-pill paused">⏸ {t(hold.reason)}</span>}
                  </div>
                  <div className="pmeta"><b>{p.disease}</b> · {p.hospital} · {p.reg}</div>
                  <div className="admin-progress"><ProgressBar percent={(p.got / p.need) * 100} /></div>
                </div>
                <div className="actions">
                  {hold ? (
                    <button className="btn btn-blue" onClick={() => resume(p)}>▶ Resume donations</button>
                  ) : (
                    <button className="btn btn-ghost" onClick={() => setDialog({ type: "pause", patient: p })}>⏸ Pause donations</button>
                  )}
                  <button className="btn btn-line-red" onClick={() => setDialog({ type: "close", patient: p })}>⛔ Close</button>
                </div>
              </div>
            );
          })}

          <AdminReviewQueue applications={queue} />
        </>
      )}

      {tab === "donors" && (
        <>
          <div className="sec-head"><h2>New donor registrations</h2></div>
          {newDonors.length === 0 && <p className="muted-sm admin-empty">Every donor is verified.</p>}
          {newDonors.map(({ account, record }) => (
            <div className="review" key={account.id} data-focus={`donor-${account.id}`} data-focus-name={`donor-name:${account.name}`}>
              <div>
                <div className="pname">{account.name} <span className="status-pill paused">Waiting</span></div>
                <div className="pmeta"><b>{record.bloodGroup || "Blood group not given"}</b> · 📍 {record.district || "—"} · {account.phone}</div>
                {record.pledges.length > 0 && <div className="pmeta">🫀 Pledged: {record.pledges.map((pl) => pl.organ).join(", ")}</div>}
              </div>
              <div className="actions">
                <button className="btn btn-green" onClick={() => updateDonor(account, record, { verified: true }, "donor_verified")}>Verify</button>
                <button className="btn btn-red" onClick={() => updateDonor(account, record, { status: "unregistered" }, "donor_rejected")}>Reject</button>
              </div>
            </div>
          ))}

          <div className="sec-head"><h2>Registered donors</h2></div>
          {donorAccounts.map(({ account, record }) => (
            <div className="review" key={account.id} data-focus={`donor-${account.id}`}>
              <div>
                <div className="pname">
                  {account.name}
                  <span className={`status-pill ${record.status}`}>{record.status === "paused" ? "Paused" : "Active"}</span>
                </div>
                <div className="pmeta"><b>{record.bloodGroup}</b> · 📍 {record.district} · {record.donations.length} donations logged</div>
              </div>
              <div className="actions">
                {record.status === "paused" ? (
                  <button className="btn btn-blue" onClick={() => updateDonor(account, record, { status: "active" }, "donor_restored")}>▶ Restore</button>
                ) : (
                  <button className="btn btn-ghost" onClick={() => updateDonor(account, record, { status: "paused" }, "donor_suspended")}>⏸ Suspend</button>
                )}
                <button className="btn btn-line-red" onClick={() => setDialog({ type: "removeDonor", donor: { account, record } })}>⛔ Remove</button>
              </div>
            </div>
          ))}

          {removedDonors.length > 0 && <div className="sec-head"><h2>Removed donors</h2></div>}
          {removedDonors.map(({ account, record }) => (
            <div className="review" key={account.id}>
              <div>
                <div className="pname">{account.name} <span className="status-pill closed-pill">Removed</span></div>
                <div className="pmeta">{t(record.removedReason)} · {formatDate(record.removedOn, lang)}</div>
              </div>
              <div className="actions">
                <button
                  className="btn btn-ghost"
                  onClick={() => updateDonor(account, record, { status: "active", removedReason: undefined, removedOn: undefined }, "donor_restored")}
                >
                  ↩ Undo remove
                </button>
              </div>
            </div>
          ))}
          <p className="muted-sm admin-empty">The sample donors in the public directory join this list once the backend is connected.</p>
        </>
      )}

      {tab === "pharmacies" && <AdminPharmacies embedded />}

      {dialog?.type === "pause" && (
        <AdminActionDialog
          title={`Pause donations to ${dialog.patient.name}?`}
          text="The campaign stays visible, but the Donate button is turned off until you resume it. The patient is told why."
          confirmLabel="⏸ Pause donations"
          onConfirm={(reason) => pause(dialog.patient, reason)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === "removeDonor" && (
        <AdminActionDialog
          title={`Remove ${dialog.donor.account.name} from the donor list?`}
          text="They disappear from the directory and can't register again with this account. Their donation history is kept. The donor is told the reason, but never a diagnosis."
          confirmLabel="⛔ Remove donor"
          danger
          reasons={DONOR_REMOVE_REASONS}
          onConfirm={(reason) => removeDonor(dialog.donor, reason)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.type === "close" && (
        <AdminActionDialog
          title={`Close ${dialog.patient.name}'s campaign?`}
          text="This cannot be undone. The campaign moves to the patient's past campaigns and the money raised is handled by the finance team."
          confirmLabel="⛔ Close campaign"
          danger
          onConfirm={(reason) => closeByAdmin(dialog.patient, reason)}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}