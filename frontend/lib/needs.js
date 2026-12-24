// What a patient is asking for: money, blood, an organ, or more than one.
// Campaigns from before this existed only asked for money.
export const noNeeds = () => ({ money: false, blood: false, bloodGroup: "", organ: false, organType: "" });

export function patientNeeds(p) {
  return { ...noNeeds(), money: true, ...p?.needs };
}

// Short chips for cards and pages, e.g. ["💰", "🩸 O−", "🫀 Kidney"] with their i18n label keys
export function needChips(needs) {
  const chips = [];
  if (needs.money) chips.push({ key: "money", icon: "💰", label: "need_money" });
  if (needs.blood) chips.push({ key: "blood", icon: "🩸", label: "need_blood", detail: needs.bloodGroup });
  if (needs.organ) chips.push({ key: "organ", icon: "🫀", label: "need_organ", detail: needs.organType });
  return chips;
}