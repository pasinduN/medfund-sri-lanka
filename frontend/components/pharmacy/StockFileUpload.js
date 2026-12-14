"use client";

import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { notifyAdmins } from "@/lib/notificationStore";
import { getMedicine, medicineName } from "@/lib/pharmacy/medicineCatalog";
import { MAX_FILE_BYTES, readStockFile, stockTemplateCsv } from "@/lib/pharmacy/stockFile";
import { updateStock } from "@/lib/pharmacy/stockStore";
import { addCatalogRequests } from "@/lib/pharmacy/catalogRequests";

function downloadTemplate(stock) {
  const rows = Object.entries(stock.items)
    .map(([id, item]) => ({ medicine: getMedicine(id), ...item }))
    .filter((row) => row.medicine);
  const blob = new Blob([stockTemplateCsv(rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "medfund-stock.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function Preview({ pharmacy, stock, result, onDone, onCancel }) {
  const { t } = useLanguage();
  const [fullList, setFullList] = useState(false);
  const [requested, setRequested] = useState(false);

  const inFile = new Set(result.matched.map((row) => row.medicine.id));
  // with "full list" ticked, anything in stock that isn't in the file is marked out of stock
  const missing = Object.entries(stock.items)
    .filter(([id, item]) => item.inStock && !inFile.has(id))
    .map(([id]) => id);

  const apply = () => {
    const changes = result.matched.map(({ medicine, price, inStock }) => ({ medicineId: medicine.id, price, inStock }));
    if (fullList) missing.forEach((id) => changes.push({ medicineId: id, inStock: false }));
    updateStock(pharmacy.id, changes, "file");
    onDone(changes.length);
  };

  const askToAdd = () => {
    const added = addCatalogRequests(pharmacy, result.unmatched);
    if (added > 0) notifyAdmins("catalog_request", { name: pharmacy.name, count: added });
    setRequested(true);
  };

  return (
    <div className="up-preview">
      <p className="up-summary">
        <span className="ok">✓ {t("up_ready").replace("{n}", result.matched.length)}</span>
        {result.unmatched.length > 0 && <span className="warn">⚠ {t("up_unmatched").replace("{n}", result.unmatched.length)}</span>}
        {result.problems.length > 0 && <span className="bad">✕ {t("up_problems").replace("{n}", result.problems.length)}</span>}
      </p>

      {result.matched.length > 0 && (
        <ul className="up-list">
          {result.matched.map(({ medicine, price, inStock }) => (
            <li key={medicine.id}>
              <span>
                {medicineName(medicine)}
                {!stock.items[medicine.id] && <em className="up-new">{t("up_new")}</em>}
              </span>
              <span>Rs {price.toLocaleString("en-LK")}</span>
              <span>{inStock ? `🟢 ${t("st_in")}` : `🔴 ${t("st_out")}`}</span>
            </li>
          ))}
        </ul>
      )}

      {result.problems.length > 0 && (
        <ul className="up-list up-problems">
          {result.problems.map((p) => (
            <li key={p.line}>
              <span>{t("up_line").replace("{n}", p.line)} · {p.name}</span>
              <span>{t(p.reason)}</span>
            </li>
          ))}
        </ul>
      )}

      {result.unmatched.length > 0 && (
        <div className="up-unmatched">
          <p className="hint">{t("up_unmatched_p")}</p>
          <ul className="up-list">
            {result.unmatched.map((row) => (
              <li key={row.line}>
                <span>{t("up_line").replace("{n}", row.line)} · {[row.brand, row.strength].filter(Boolean).join(" ") || "—"}</span>
                <span>{row.barcode}</span>
              </li>
            ))}
          </ul>
          <button className="btn btn-soft" disabled={requested} onClick={askToAdd}>
            {requested ? `✓ ${t("up_requested")}` : t("up_request_btn").replace("{n}", result.unmatched.length)}
          </button>
        </div>
      )}

      {result.matched.length > 0 && (
        <>
          <label className="ph-check up-full">
            <input type="checkbox" checked={fullList} onChange={(e) => setFullList(e.target.checked)} />
            <span>
              {t("up_full_list")}
              {fullList && missing.length > 0 && <small>{t("up_full_list_n").replace("{n}", missing.length)}</small>}
            </span>
          </label>
          <div className="up-actions">
            <button className="btn btn-green" onClick={apply}>{t("up_apply").replace("{n}", result.matched.length)}</button>
            <button className="btn btn-soft" onClick={onCancel}>{t("st_cancel")}</button>
          </div>
        </>
      )}
      {result.matched.length === 0 && <button className="btn btn-soft" onClick={onCancel}>{t("st_cancel")}</button>}
    </div>
  );
}

export default function StockFileUpload({ pharmacy, stock }) {
  const { t } = useLanguage();
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(0);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    // clear the input so choosing the same file again still triggers a change
    e.target.value = "";
    if (!file) return;
    setDone(0);
    setResult(null);
    if (!/\.csv$/i.test(file.name)) return setError(t("up_err_type"));
    if (file.size > MAX_FILE_BYTES) return setError(t("up_err_size"));

    const parsed = readStockFile(await file.text());
    if (parsed.error) return setError(t(parsed.error));
    setError("");
    setResult(parsed);
  };

  return (
    <div className="panel">
      <h3>📄 {t("up_title")}</h3>
      <ol className="up-steps">
        <li>
          {t("up_step1")}{" "}
          <button type="button" className="linkbtn" onClick={() => downloadTemplate(stock)}>{t("up_template")}</button>
        </li>
        <li>{t("up_step2")}</li>
        <li>{t("up_step3")}</li>
      </ol>

      {!result && (
        <label className="btn btn-blue up-pick">
          {t("up_choose")}
          <input type="file" accept=".csv,text/csv" onChange={handleFile} hidden />
        </label>
      )}
      {error && <div className="form-error" role="alert">{error}</div>}
      {done > 0 && <div className="form-info">{t("up_done").replace("{n}", done)}</div>}

      {result && (
        <Preview
          pharmacy={pharmacy}
          stock={stock}
          result={result}
          onDone={(count) => {
            setResult(null);
            setDone(count);
          }}
          onCancel={() => setResult(null)}
        />
      )}
    </div>
  );
}