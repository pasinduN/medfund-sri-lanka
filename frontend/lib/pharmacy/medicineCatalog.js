// The MedFund medicine list. Pharmacies pick from it instead of typing names,
// so the same medicine is spelled the same way everywhere and search can find it.
// Each entry is one brand, strength and pack, written the way it is on the box.
// TODO: the backend builds this list from the NMRA registered products list; barcodes come from the packs

// otc = no prescription · rx = prescription needed · controlled = never sold online
// `image` is optional: a picture in public/medicine-images/, e.g. image: "/medicine-images/panadol.jpg".
// (Not public/medicines/ — that would clash with the /medicines pages.)
// A pharmacy's own photo of its pack is shown before this one; with neither, an icon for the form.
export const FORMS = ["tablet", "capsule", "syrup", "injection", "inhaler", "sachet", "drops", "cream"];
export const CATEGORIES = ["otc", "rx", "controlled"];

export const MEDICINES = [
  { id: "m01", brand: "Panadol", generic: "Paracetamol", strength: "500 mg", form: "tablet", pack: "Card of 12 tablets", category: "otc", barcode: "DEMO-0001", image: "/medicine-images/panadol.jpg" },
  { id: "m02", brand: "Piriton", generic: "Chlorphenamine", strength: "4 mg", form: "tablet", pack: "Card of 10 tablets", category: "otc", barcode: "DEMO-0002" },
  { id: "m03", brand: "Jeevanee", generic: "Oral rehydration salts", strength: "", form: "sachet", pack: "1 sachet", category: "otc", barcode: "DEMO-0003" },
  { id: "m04", brand: "Amoxil", generic: "Amoxicillin", strength: "500 mg", form: "capsule", pack: "Card of 10 capsules", category: "rx", barcode: "DEMO-0004" },
  { id: "m05", brand: "Augmentin", generic: "Amoxicillin + clavulanic acid", strength: "625 mg", form: "tablet", pack: "Card of 7 tablets", category: "rx", barcode: "DEMO-0005" },
  { id: "m06", brand: "Glucophage", generic: "Metformin", strength: "500 mg", form: "tablet", pack: "Card of 10 tablets", category: "rx", barcode: "DEMO-0006" },
  { id: "m07", brand: "Lipitor", generic: "Atorvastatin", strength: "10 mg", form: "tablet", pack: "Card of 10 tablets", category: "rx", barcode: "DEMO-0007" },
  { id: "m08", brand: "Cozaar", generic: "Losartan", strength: "50 mg", form: "tablet", pack: "Card of 14 tablets", category: "rx", barcode: "DEMO-0008" },
  { id: "m09", brand: "Losec", generic: "Omeprazole", strength: "20 mg", form: "capsule", pack: "Card of 14 capsules", category: "rx", barcode: "DEMO-0009" },
  { id: "m10", brand: "Eltroxin", generic: "Levothyroxine", strength: "50 mcg", form: "tablet", pack: "Bottle of 100 tablets", category: "rx", barcode: "DEMO-0010" },
  { id: "m11", brand: "Ventolin", generic: "Salbutamol", strength: "100 mcg", form: "inhaler", pack: "1 inhaler, 200 puffs", category: "rx", barcode: "DEMO-0011" },
  { id: "m12", brand: "Clexane", generic: "Enoxaparin", strength: "40 mg", form: "injection", pack: "1 prefilled syringe", category: "rx", barcode: "DEMO-0012" },
  { id: "m13", brand: "Rivotril", generic: "Clonazepam", strength: "0.5 mg", form: "tablet", pack: "Card of 10 tablets", category: "controlled", barcode: "DEMO-0013" },
  { id: "m14", brand: "Valium", generic: "Diazepam", strength: "5 mg", form: "tablet", pack: "Card of 10 tablets", category: "controlled", barcode: "DEMO-0014" },
];

const byId = Object.fromEntries(MEDICINES.map((m) => [m.id, m]));

export const getMedicine = (id) => byId[id] ?? null;

// "Panadol 500 mg" — the name as people say it and as doctors write it
export const medicineName = (m) => [m.brand, m.strength].filter(Boolean).join(" ");

// Matches the start of any word in the brand or generic name, so "aug" finds Augmentin
export function searchCatalog(query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const startsAWord = (text) => text.toLowerCase().split(/[\s+]+/).some((word) => word.startsWith(q));
  return MEDICINES.filter((m) => startsAWord(m.brand) || startsAWord(m.generic));
}