// Reading and writing stock files (CSV). A pharmacy exports its stock from Excel or its POS
// system as CSV, uploads it, checks the preview, and the rows go through updateStock() like any other change.
import { MEDICINES, medicineName } from "./medicineCatalog";

export const MAX_FILE_BYTES = 1_000_000;
export const MAX_ROWS = 5000;

export const TEMPLATE_HEADER = ["brand_name", "strength", "barcode", "price", "in_stock"];

// Other column names people are likely to use for the same thing
const COLUMN_NAMES = {
  brand: ["brand_name", "brand", "medicine", "medicine_name", "name", "item"],
  strength: ["strength", "dose"],
  barcode: ["barcode", "gtin", "ean"],
  price: ["price", "price_rs", "selling_price", "rate"],
  stock: ["in_stock", "stock", "quantity", "qty", "available"],
};

// lower case, no spaces, so "Panadol 500 MG" and "panadol500mg" compare equal
const squash = (value) => String(value ?? "").toLowerCase().replace(/[\s_]+/g, "");

const BY_BARCODE = Object.fromEntries(MEDICINES.filter((m) => m.barcode).map((m) => [squash(m.barcode), m]));
const BY_NAME = Object.fromEntries(MEDICINES.map((m) => [`${squash(m.brand)}|${squash(m.strength)}`, m]));

// Handles quoted cells, "" inside quotes, Windows line endings and Excel's BOM.
// Excel in some regions saves with ; instead of , so the first line decides.
export function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes(",") || !firstLine.includes(";") ? "," : ";";

  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((value) => value.trim()));
}

// "yes", "in stock", "1" or a quantity like 40 → true; "no", "0", "out" → false
function readInStock(value) {
  const v = squash(value);
  if (!v) return true;
  if (["yes", "y", "true", "instock", "in", "available"].includes(v)) return true;
  if (["no", "n", "false", "outofstock", "out", "none"].includes(v)) return false;
  const quantity = Number(v);
  return Number.isFinite(quantity) ? quantity > 0 : null;
}

// Returns { error } for a file we can't use, otherwise
// { matched, unmatched, problems, total } for the preview. Later rows win over earlier ones.
export function readStockFile(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: "up_err_empty" };
  if (rows.length - 1 > MAX_ROWS) return { error: "up_err_too_many" };

  const header = rows[0].map(squash);
  const column = Object.fromEntries(
    Object.entries(COLUMN_NAMES).map(([key, names]) => [key, header.findIndex((h) => names.map(squash).includes(h))]),
  );
  if (column.price < 0 || (column.brand < 0 && column.barcode < 0)) return { error: "up_err_columns" };

  const matched = new Map();
  const unmatched = [];
  const problems = [];

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const get = (key) => (column[key] >= 0 ? (cells[column[key]] ?? "").trim() : "");
    const brand = get("brand");
    const strength = get("strength");
    const barcode = get("barcode");

    if (!brand && !barcode) {
      problems.push({ line, name: "—", reason: "up_bad_name" });
      return;
    }
    const medicine = BY_BARCODE[squash(barcode)] ?? BY_NAME[`${squash(brand)}|${squash(strength)}`];
    if (!medicine) {
      unmatched.push({ line, brand, strength, barcode });
      return;
    }

    // "Rs 1,250.00" → 1250
    const price = Number(get("price").replace(/[^\d.]/g, ""));
    if (!(price > 0)) {
      problems.push({ line, name: medicineName(medicine), reason: "up_bad_price" });
      return;
    }
    const inStock = readInStock(get("stock"));
    if (inStock === null) {
      problems.push({ line, name: medicineName(medicine), reason: "up_bad_stock" });
      return;
    }
    matched.set(medicine.id, { medicine, price, inStock, line });
  });

  return { matched: [...matched.values()], unmatched, problems, total: rows.length - 1 };
}

const csvCell = (value) => {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// The template is the pharmacy's current list, so it can edit prices and stock and upload it back.
// The BOM makes Excel open the file as UTF-8.
export function stockTemplateCsv(rows) {
  const lines = [TEMPLATE_HEADER, ...rows.map(({ medicine, price, inStock }) => [medicine.brand, medicine.strength, medicine.barcode, price, inStock ? "yes" : "no"])];
  return "\uFEFF" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n") + "\r\n";
}