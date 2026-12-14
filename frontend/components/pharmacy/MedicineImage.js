import Image from "next/image";

const FORM_ICON = { tablet: "💊", capsule: "💊", syrup: "🧴", injection: "💉", inhaler: "🌬️", sachet: "🧂", drops: "💧", cream: "🧴" };

// The medicine's photo if the catalog has one, otherwise a big icon for its form
export default function MedicineImage({ medicine, size = 160 }) {
  if (medicine.image) {
    return (
      <span className="med-img">
        <Image src={medicine.image} alt={medicine.brand} width={size} height={size} />
      </span>
    );
  }
  return (
    <span className="med-img placeholder" aria-hidden="true">
      {FORM_ICON[medicine.form] ?? "💊"}
    </span>
  );
}