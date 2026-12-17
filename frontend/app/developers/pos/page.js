import Link from "next/link";
import { POS_API } from "@/lib/pharmacy/posConfig";

// A public page a pharmacy can hand to its POS / billing software company.
// Developer docs stay in English, like the admin screens.
export const metadata = {
  title: "POS API for pharmacies — MedFund Sri Lanka",
  description: "How pharmacy POS and billing systems can send stock and prices to MedFund.",
};

const REQUEST = `POST ${POS_API.stockPath}
Authorization: Bearer mfpos_3f9c…
Content-Type: application/json

{
  "full": false,
  "items": [
    { "barcode": "DEMO-0001", "price": 60, "inStock": true },
    { "barcode": "DEMO-0009", "price": 560, "inStock": false }
  ]
}`;

const RESPONSE = `HTTP 200
{
  "ok": true,
  "received": 2,
  "updated": 2,
  "markedOut": 0,
  "unknown": [],
  "requested": 0,
  "confirmedAt": "2026-12-16T10:45:00.000Z"
}`;

const CURL = `curl -X POST "$MEDFUND_API${POS_API.stockPath}" \\
  -H "Authorization: Bearer $MEDFUND_POS_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"full":false,"items":[{"barcode":"DEMO-0001","price":60,"inStock":true}]}'`;

const FIELDS = [
  ["full", "boolean, optional", "true = this is the whole stock list. Medicines MedFund has for this pharmacy that are not in the list become out of stock. Default false (only the items sent change)."],
  ["items", "array, required", `1 to ${POS_API.maxItems} items.`],
  ["items[].barcode", "string", "The pack's barcode. Preferred way to say which medicine it is."],
  ["items[].medicineId", "string", "MedFund's medicine id, if you don't have a barcode."],
  ["items[].name", "string, optional", "The product name in your POS. Helps MedFund add a barcode it doesn't know yet."],
  ["items[].price", "number, required", "Selling price per pack in LKR, above 0."],
  ["items[].inStock", "boolean, required", "true if the shop has it now."],
];

const ERRORS = [
  ["400", "bad_body / no_items", "The body isn't JSON with an items array, or the array is empty."],
  ["401", "invalid_key", "No key, or a key MedFund doesn't know."],
  ["401", "key_revoked", "The pharmacy turned this key off. Ask them for a new one."],
  ["403", "pharmacy_not_verified", "The pharmacy isn't verified (or was suspended) on MedFund."],
  ["413", "too_many_items", `More than ${POS_API.maxItems} items. Split the list into several requests.`],
  ["422", "invalid_items", "Some items have a bad price or inStock. Nothing was saved; the answer lists each bad item by index."],
  ["429", "rate_limited", `More than ${POS_API.rateLimitPerMinute} requests a minute with one key. Wait and retry.`],
  ["503", "try_again", "MedFund couldn't save. Retry after a short wait."],
];

const PLANNED = [
  ["GET /api/v1/pos/orders?status=accepted&since=…", "Orders the pharmacy accepted on MedFund, so the POS can bill them."],
  ["PATCH /api/v1/pos/orders/{id}", "Send back { \"posBillNo\": \"…\" } so the customer's MedFund receipt shows the shop's bill number."],
  ["Webhooks", "MedFund calls your URL when a new order arrives, instead of you asking every few minutes."],
];

export default function PosApiPage() {
  return (
    <div className="wrap ph-page dev-doc">
      <p className="hint">For pharmacy POS and billing software companies · API {POS_API.version}</p>
      <h1>MedFund POS API</h1>
      <p>
        MedFund Sri Lanka helps patients find hard-to-get medicines at verified pharmacies. If a pharmacy uses your
        software, it can keep its MedFund stock and prices up to date automatically, so the pharmacy doesn&apos;t
        type anything twice. Every accepted update also counts as the pharmacy confirming its list is correct.
      </p>

      <h2>1. Keys</h2>
      <ul>
        <li>The pharmacy makes a key in <b>My Pharmacy → POS connection</b> and gives it to you. Keys start with <code>mfpos_</code>.</li>
        <li>Send it in every request as <code>Authorization: Bearer &lt;key&gt;</code>. Never put it in a URL, a log or a receipt.</li>
        <li>Use HTTPS only. Store the key like a password (encrypted, on the shop&apos;s computer or your server).</li>
        <li>One key per shop installation. If a key leaks, the pharmacy turns it off and makes a new one.</li>
        <li>A key can only update that one pharmacy&apos;s stock. It can&apos;t see customers or prescriptions.</li>
      </ul>

      <h2>2. Send stock — <code>POST {POS_API.stockPath}</code></h2>
      <pre className="pos-result" tabIndex={0}>{REQUEST}</pre>
      <table className="pos-table dev-table">
        <thead><tr><th>Field</th><th>Type</th><th>Meaning</th></tr></thead>
        <tbody>{FIELDS.map(([f, type, text]) => <tr key={f}><td><code>{f}</code></td><td>{type}</td><td>{text}</td></tr>)}</tbody>
      </table>
      <p>Answer:</p>
      <pre className="pos-result ok" tabIndex={0}>{RESPONSE}</pre>
      <ul>
        <li>
          <code>unknown</code> lists barcodes MedFund doesn&apos;t have yet. They are skipped and the rest are saved.
          MedFund asks its team to add each new barcode once (<code>requested</code> is how many were new this time).
          Once added, the next update puts it in the pharmacy&apos;s list — no extra work for anyone. Send <code>name</code> to make this faster.
        </li>
        <li>Sending the same request twice is safe; the result is the same.</li>
      </ul>
      <pre className="pos-result" tabIndex={0}>{CURL}</pre>

      <h2>3. When to send</h2>
      <ul>
        <li>The items that changed, after each sale or stock receipt, or every 15 minutes.</li>
        <li>The whole list with <code>&quot;full&quot;: true</code> once a day, after closing.</li>
        <li>At least once every 7 days. After 7 days customers are asked to call first; after 14 days the stock is hidden.</li>
        <li>If a request fails with 429 or 503, wait and retry (1 min, then 5 min, then 15 min).</li>
      </ul>

      <h2>4. Errors</h2>
      <table className="pos-table dev-table">
        <thead><tr><th>HTTP</th><th>error</th><th>What to do</th></tr></thead>
        <tbody>{ERRORS.map(([code, error, text]) => <tr key={error}><td>{code}</td><td><code>{error}</code></td><td>{text}</td></tr>)}</tbody>
      </table>

      <h2>5. Coming next</h2>
      <table className="pos-table dev-table">
        <tbody>{PLANNED.map(([what, text]) => <tr key={what}><td><code>{what}</code></td><td>{text}</td></tr>)}</tbody>
      </table>

      <p className="form-info">
        This is a demo. The live address and test keys will be shared with POS companies before launch. Pharmacies can
        try the API now in <Link href="/pharmacy/connect">My Pharmacy → POS connection → Try it</Link>.
      </p>
    </div>
  );
}