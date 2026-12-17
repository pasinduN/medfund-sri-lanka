// Checks the translations in lib/i18n.js against the code. Run: npm run check:i18n
//  ✗ used in the code but missing from i18n.js (shows the key itself on the page)
//  ✗ written twice in i18n.js (the second one silently wins)
//  ✗ missing or empty Sinhala / Tamil
//  ? Sinhala the same as English (maybe not translated yet)
//  ? never used in the code (can probably be deleted)
// It reads the files as text, so it never changes anything.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const I18N = join(ROOT, "lib", "i18n.js");
const FOLDERS = ["app", "components", "lib"];
const LANGS = ["en", "si", "ta"];

// ---------- read i18n.js ----------
const source = readFileSync(I18N, "utf8");
const STR = String.raw`"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|` + "`(?:\\\\.|[^`\\\\])*`";
const ENTRY = new RegExp(String.raw`(?:^|[\s,{])([A-Za-z_][\w]*)\s*:\s*\{((?:[^{}"'` + "`" + `]|${STR})*)\}`, "g");
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const valueOf = (body, lang) => {
  const m = new RegExp(String.raw`\b${lang}\s*:\s*(${STR})`).exec(body);
  return m ? m[1].slice(1, -1) : null;
};

const defined = new Map();
const duplicates = [];
for (const m of source.matchAll(ENTRY)) {
  const [, key, body] = m;
  if (!/\ben\s*:/.test(body)) continue; // not a translation
  const entry = { key, line: lineOf(source, m.index + m[0].indexOf(key)), ...Object.fromEntries(LANGS.map((l) => [l, valueOf(body, l)])) };
  if (defined.has(key)) duplicates.push({ key, first: defined.get(key).line, again: entry.line });
  defined.set(key, entry);
}

// ---------- read the code ----------
function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" || name.startsWith(".") ? [] : files(path);
    return /\.(js|jsx|mjs)$/.test(name) && path !== I18N ? [path] : [];
  });
}

const used = new Map(); // key → "file:line"
const prefixes = new Set(); // from t(`po_to_${x}`) and similar
const literals = new Set(); // every "snake_case" string, for keys passed around in lists
for (const file of FOLDERS.flatMap((f) => files(join(ROOT, f)))) {
  const code = readFileSync(file, "utf8");
  const where = (i) => `${relative(ROOT, file)}:${lineOf(code, i)}`;
  for (const m of code.matchAll(/\bt\(\s*["']([\w]+)["']/g)) if (!used.has(m[1])) used.set(m[1], where(m.index));
  for (const m of code.matchAll(/\bt\(\s*`([\w]*)\$\{/g)) prefixes.add(m[1]);
  // any quoted word that is also a key counts as used (keys passed around in lists, like "trust1")
  for (const m of code.matchAll(/["'`]([A-Za-z_][\w]*)["'`]/g)) if (defined.has(m[1])) literals.add(m[1]);
  // notify(user, "order_ready") is shown with the key note_order_ready
  for (const m of code.matchAll(/\bnotify(?:Admins)?\([^)]*?["'`]([\w]+)(\$\{)?/g)) {
    if (m[2]) prefixes.add(`note_${m[1]}`);
    else literals.add(`note_${m[1]}`);
  }
}

// ---------- report ----------
const missing = [...used].filter(([key]) => !defined.has(key));
const noTranslation = [...defined.values()].filter((e) => !e.si || !e.ta || !e.en);
const sameAsEnglish = [...defined.values()].filter((e) => e.si && e.en && e.si === e.en);
const unused = [...defined.keys()].filter(
  (key) => !used.has(key) && !literals.has(key) && ![...prefixes].some((p) => p && key.startsWith(p)),
);

const section = (icon, title, rows) => {
  console.log(`\n${icon} ${title} (${rows.length})`);
  rows.slice(0, 200).forEach((r) => console.log(`   ${r}`));
};

console.log(`i18n.js has ${defined.size} keys · the code uses ${used.size} directly`);
section("✗", "Used in the code but not in i18n.js", missing.map(([k, w]) => `${k}  ← ${w}`));
section("✗", "Written twice (the later one wins — delete one)", duplicates.map((d) => `${d.key}  lines ${d.first} and ${d.again}`));
section("✗", "Missing or empty si / ta", noTranslation.map((e) => `${e.key}  line ${e.line}  missing: ${LANGS.filter((l) => !e[l]).join(", ")}`));
section("?", "Sinhala same as English (fine for names like POS, else translate)", sameAsEnglish.map((e) => `${e.key}  line ${e.line}  "${e.si}"`));
section("?", "Not found in the code (check, then delete if really unused)", unused.map((k) => `${k}  line ${defined.get(k).line}`));

const problems = missing.length + duplicates.length + noTranslation.length;
console.log(problems ? `\n${problems} thing(s) to fix.` : "\n✓ No missing, double or untranslated keys.");
process.exitCode = problems ? 1 : 0;