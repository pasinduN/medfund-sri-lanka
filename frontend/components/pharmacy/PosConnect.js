"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { usePharmacyStock } from "@/lib/pharmacy/stockStore";
import { getMedicine } from "@/lib/pharmacy/medicineCatalog";
import { MAX_ACTIVE_KEYS, createKey, isActive, maskKey, revokeKey, usePos } from "@/lib/pharmacy/posKeys";
import { handleStockPush } from "@/lib/pharmacy/posApi";
import { POS_API } from "@/lib/pharmacy/posConfig";

const when = (iso) => new Date(iso).toLocaleString("en-LK", { dateStyle: "medium", timeStyle: "short" });

function NewKeyReveal({ secret, onDone }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="pos-reveal" role="status">
      <b>🔑 {t("pos_key_made")}</b>
      <code className="pos-secret">{secret}</code>
      <div className="po-actions">
        <button className="btn btn-blue" onClick={copy}>{copied ? `✓ ${t("pos_copied")}` : t("pos_copy")}</button>
        <button className="btn btn-soft" onClick={onDone}>{t("pos_saved_it")}</button>
      </div>
      <p className="form-error">⚠ {t("pos_key_once")}</p>
    </div>
  );
}

function KeyRow({ k }) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const active = isActive(k);
  return (
    <li className={`pos-key ${active ? "" : "off"}`}>
      <div>
        <b>{k.name}</b> <code>{maskKey(k)}</code>
        <small>
          {t("pos_made_on").replace("{date}", when(k.createdOn))} ·{" "}
          {k.lastUsed ? t("pos_last_used").replace("{date}", when(k.lastUsed)) : t("pos_never_used")}
        </small>
      </div>
      {active ? (
        confirming ? (
          <span className="po-actions">
            <button className="btn btn-line-red" onClick={() => revokeKey(k.id)}>{t("pos_revoke_yes")}</button>
            <button className="linkbtn" onClick={() => setConfirming(false)}>{t("st_cancel")}</button>
          </span>
        ) : (
          <button className="btn btn-soft" onClick={() => setConfirming(true)}>{t("pos_revoke")}</button>
        )
      ) : (
        <span className="pos-off">{t("pos_revoked")}</span>
      )}
    </li>
  );
}

function Keys({ pharmacy, keys }) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [secret, setSecret] = useState(null);
  const [error, setError] = useState("");
  const activeCount = keys.filter(isActive).length;

  const make = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError(t("pos_err_name"));
    const made = await createKey(pharmacy.id, name);
    if (!made) return setError(t("pos_err_limit").replace("{n}", MAX_ACTIVE_KEYS));
    setSecret(made);
    setName("");
    setError("");
  };

  return (
    <section className="panel">
      <h3>🔑 {t("pos_keys")}</h3>
      {secret && <NewKeyReveal secret={secret} onDone={() => setSecret(null)} />}
      {keys.length > 0 ? (
        <ul className="pos-keys">
          {[...keys].reverse().map((k) => <KeyRow key={`${k.id}-${k.revokedOn ?? ""}`} k={k} />)}
        </ul>
      ) : (
        <p className="hint">{t("pos_no_keys")}</p>
      )}
      {!secret && activeCount < MAX_ACTIVE_KEYS && (
        <form className="pos-new" onSubmit={make}>
          <label htmlFor="pos-name">{t("pos_key_name")}</label>
          <div className="pos-new-row">
            <input id="pos-name" value={name} maxLength={40} placeholder={t("pos_key_name_hint")} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-green">{t("pos_make_key")}</button>
          </div>
        </form>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}

function History({ log }) {
  const { t } = useLanguage();
  return (
    <section className="panel">
      <h3>🕒 {t("pos_history")}</h3>
      {log.length === 0 ? (
        <p className="hint">{t("pos_no_history")}</p>
      ) : (
        <div className="pos-table-wrap">
          <table className="pos-table">
            <thead>
              <tr>
                <th>{t("rc_date")}</th><th>{t("pos_key")}</th><th>{t("pos_col_received")}</th>
                <th>{t("pos_col_updated")}</th><th>{t("pos_col_out")}</th><th>{t("pos_col_unknown")}</th>
              </tr>
            </thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.date + l.keyId}>
                  <td>{when(l.date)}</td><td>{l.keyName}</td><td>{l.received}</td>
                  <td>{l.updated}</td><td>{l.markedOut}</td>
                  <td title={l.unknown.join(", ")}>{l.unknown.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint pos-note">ℹ️ {t("pos_unknown_note")}</p>
    </section>
  );
}

// A small stand-in for a POS system, so the pharmacy (and a POS developer) can see
// exactly what the API answers before any real software is connected
function TryIt({ stock }) {
  const { t } = useLanguage();
  const sample = Object.entries(stock.items)
    .slice(0, 2)
    .map(([id, item]) => ({ barcode: getMedicine(id)?.barcode, price: item.price, inStock: item.inStock }));
  const [key, setKey] = useState("");
  const [json, setJson] = useState(JSON.stringify({ full: false, items: sample }, null, 2));
  const [result, setResult] = useState(null);

  const send = async () => {
    let body;
    try {
      body = JSON.parse(json);
    } catch {
      setResult({ status: 400, body: { error: "bad_json", message: "That isn't valid JSON." } });
      return;
    }
    setResult(await handleStockPush({ authorization: `Bearer ${key.trim()}`, body }));
  };

  return (
    <details className="panel pos-try">
      <summary>🧪 {t("pos_try")}</summary>
      <p className="hint">{t("pos_try_p")}</p>
      <label htmlFor="pos-try-key">{t("pos_key")}</label>
      <input id="pos-try-key" value={key} placeholder="mfpos_…" onChange={(e) => setKey(e.target.value)} />
      <label htmlFor="pos-try-body">POST {POS_API.stockPath}</label>
      <textarea id="pos-try-body" rows={10} spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} />
      <button className="btn btn-blue" onClick={send}>{t("pos_try_send")}</button>
      {result && (
        <pre className={`pos-result ${result.status === 200 ? "ok" : "bad"}`} tabIndex={0} role="status">
          {`HTTP ${result.status}\n${JSON.stringify(result.body, null, 2)}`}
        </pre>
      )}
    </details>
  );
}

export default function PosConnect() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  const stock = usePharmacyStock(pharmacy?.id);
  const { keys, log } = usePos(pharmacy?.id);

  let body;
  if (!hydrated) body = <div className="skeleton" style={{ height: 300 }} />;
  else if (!canSell(pharmacy)) body = <div className="panel"><p>{t("st_locked")}</p></div>;
  else {
    const lastPos = log[0]?.date;
    body = (
      <>
        <section className="panel pos-intro">
          <p>{t("pos_intro")}</p>
          <p className={lastPos ? "pos-state on" : "pos-state"}>
            {lastPos ? `🟢 ${t("pos_connected").replace("{date}", when(lastPos))}` : `⚪ ${t("pos_not_connected")}`}
          </p>
          <ol className="pos-steps">
            <li>{t("pos_step1")}</li>
            <li>{t("pos_step2")}</li>
            <li>{t("pos_step3")}</li>
          </ol>
          <Link className="btn btn-soft" href="/developers/pos" target="_blank">📄 {t("pos_dev_page")}</Link>
        </section>
        <Keys pharmacy={pharmacy} keys={keys} />
        <History log={log} />
        <TryIt stock={stock} />
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div><h2>🔌 {t("ph_tool_pos")}</h2></div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      <div className="pos-page">{body}</div>
    </div>
  );
}