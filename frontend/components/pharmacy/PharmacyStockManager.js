"use client";

import { useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/AuthProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { useHydrated } from "@/lib/useHydrated";
import { canSell, usePharmacyOf } from "@/lib/pharmacy/pharmacyStore";
import { getMedicine, medicineName, searchCatalog } from "@/lib/pharmacy/medicineCatalog";
import { STOCK_RULES, confirmStock, daysSince, freshness, updateStock, usePharmacyStock } from "@/lib/pharmacy/stockStore";
import StockFileUpload from "./StockFileUpload";

// reuses the colours of the pharmacy status banner
const BANNER_LOOK = { fresh: "verified", stale: "pending", hidden: "suspended" };
const BANNER_ICON = { fresh: "✅", stale: "⏳", hidden: "🙈" };

function CategoryTag({ category }) {
  const { t } = useLanguage();
  return <span className={`st-cat ${category}`}>{t(`med_cat_${category}`)}</span>;
}

function FreshnessBanner({ pharmacyId, stock }) {
  const { t } = useLanguage();
  const state = freshness(stock);
  const days = daysSince(stock.lastConfirmed);
  let when = t("st_never");
  if (days === 0) when = t("st_today");
  else if (Number.isFinite(days)) when = t("st_days_ago").replace("{n}", days);

  return (
    <div className={`ph-status st-banner ${BANNER_LOOK[state]}`} role="status">
      <span className="ic" aria-hidden="true">{BANNER_ICON[state]}</span>
      <div>
        <b>{t(`st_${state}`)}</b>
        <p>
          {t("st_confirmed_on").replace("{when}", when)}{" "}
          {t(`st_${state}_p`).replace("{n}", STOCK_RULES.hideAfterDays)}
        </p>
        <p className="hint">{t("st_confirm_hint")}</p>
      </div>
      <button className="btn btn-green" onClick={() => confirmStock(pharmacyId)}>✓ {t("st_confirm_btn")}</button>
    </div>
  );
}

function AddMedicine({ pharmacyId, listed }) {
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(null);
  const [price, setPrice] = useState("");
  const [error, setError] = useState("");

  const matches = searchCatalog(query).slice(0, 6);

  const reset = () => {
    setQuery("");
    setPicked(null);
    setPrice("");
    setError("");
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const amount = Number(price);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError(t("st_err_price"));
      return;
    }
    updateStock(pharmacyId, [{ medicineId: picked.id, price: amount, inStock: true }], "manual");
    reset();
  };

  return (
    <div className="panel">
      <h3>{t("st_add_title")}</h3>
      {picked ? (
        <form className="st-picked" onSubmit={handleAdd}>
          <div>
            <b>{medicineName(picked)}</b> <CategoryTag category={picked.category} />
            <small>{picked.generic} · {t(`med_form_${picked.form}`)} · {picked.pack}</small>
          </div>
          <label className="st-price">
            {t("st_price")}
            <input type="number" min="1" step="any" inputMode="decimal" autoFocus value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-green">{t("st_add_btn")}</button>
          <button type="button" className="btn btn-soft" onClick={reset}>{t("st_cancel")}</button>
          {error && <div className="form-error" role="alert">{error}</div>}
        </form>
      ) : (
        <>
          <input
            type="search"
            className="st-search"
            placeholder={t("st_search_ph")}
            aria-label={t("st_search_ph")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() && (
            <ul className="st-suggest">
              {matches.length === 0 && <li className="hint">{t("st_no_match")}</li>}
              {matches.map((m) => (
                <li key={m.id}>
                  <button type="button" disabled={listed.has(m.id)} onClick={() => setPicked(m)}>
                    <span><b>{medicineName(m)}</b> · {m.pack}</span>
                    <small>{listed.has(m.id) ? t("st_already") : m.generic}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">{t("st_bulk_hint")}</p>
        </>
      )}
    </div>
  );
}

function StockRow({ pharmacyId, medicine, item }) {
  const { t } = useLanguage();
  const [price, setPrice] = useState(String(item.price));

  const savePrice = () => {
    const amount = Number(price);
    if (Number.isFinite(amount) && amount > 0 && amount !== item.price) {
      updateStock(pharmacyId, [{ medicineId: medicine.id, price: amount }], "manual");
    } else {
      setPrice(String(item.price));
    }
  };

  return (
    <li className="st-row">
      <div className="st-name">
        <b>{medicineName(medicine)}</b> <CategoryTag category={medicine.category} />
        <small>{medicine.pack}</small>
        {medicine.category === "controlled" && <small className="st-note">{t("st_controlled_note")}</small>}
      </div>
      <label className="st-price">
        <span>Rs</span>
        <input
          type="number"
          min="1"
          step="any"
          inputMode="decimal"
          aria-label={`${t("st_price")}: ${medicineName(medicine)}`}
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          onBlur={savePrice}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </label>
      <button
        className={`st-toggle ${item.inStock ? "in" : "out"}`}
        aria-pressed={item.inStock}
        onClick={() => updateStock(pharmacyId, [{ medicineId: medicine.id, inStock: !item.inStock }], "manual")}
      >
        {item.inStock ? `🟢 ${t("st_in")}` : `🔴 ${t("st_out")}`}
      </button>
      <button
        className="st-remove"
        aria-label={`${t("st_remove")}: ${medicineName(medicine)}`}
        title={t("st_remove")}
        onClick={() => updateStock(pharmacyId, [{ medicineId: medicine.id, remove: true }], "manual")}
      >
        ✕
      </button>
    </li>
  );
}

function StockList({ pharmacyId, stock }) {
  const { t } = useLanguage();
  const [filter, setFilter] = useState("");
  const words = filter.trim().toLowerCase();

  const rows = Object.entries(stock.items)
    .map(([id, item]) => ({ medicine: getMedicine(id), item }))
    .filter(({ medicine }) => medicine && (!words || medicineName(medicine).toLowerCase().includes(words)))
    .sort((a, b) => medicineName(a.medicine).localeCompare(medicineName(b.medicine)));

  const total = Object.keys(stock.items).length;

  return (
    <div className="panel">
      <div className="st-list-head">
        <h3>{t("st_my_list").replace("{n}", total)}</h3>
        {total > 0 && (
          <input type="search" placeholder={t("st_filter_ph")} aria-label={t("st_filter_ph")} value={filter} onChange={(e) => setFilter(e.target.value)} />
        )}
      </div>
      {total === 0 ? (
        <p>{t("st_empty")}</p>
      ) : (
        <ul className="st-rows">
          {rows.map(({ medicine, item }) => (
            // a new key after each save resets the price box to the saved value
            <StockRow key={`${medicine.id}-${item.updatedOn ?? ""}`} pharmacyId={pharmacyId} medicine={medicine} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

export default function PharmacyStockManager() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const hydrated = useHydrated();
  const pharmacy = usePharmacyOf(user?.id);
  const stock = usePharmacyStock(pharmacy?.id);

  let body;
  if (!hydrated) {
    body = <div className="skeleton" style={{ height: 320 }} />;
  } else if (!canSell(pharmacy)) {
    body = <div className="panel"><p>{t("st_locked")}</p></div>;
  } else {
    body = (
      <>
        <FreshnessBanner pharmacyId={pharmacy.id} stock={stock} />
        <StockFileUpload pharmacy={pharmacy} stock={stock} />
        <AddMedicine pharmacyId={pharmacy.id} listed={new Set(Object.keys(stock.items))} />
        <StockList pharmacyId={pharmacy.id} stock={stock} />
      </>
    );
  }

  return (
    <div className="wrap ph-page">
      <div className="sec-head">
        <div>
          <h2>💊 {t("st_title")}</h2>
          <p className="hint">{t("st_sub")}</p>
        </div>
        <Link className="btn btn-soft" href="/pharmacy">{t("ph_back_dash")}</Link>
      </div>
      {body}
    </div>
  );
}