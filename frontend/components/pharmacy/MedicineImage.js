import Image from "next/image";

const FORM_ICON = { tablet: "💊", capsule: "💊", syrup: "🧴", injection: "💉", inhaler: "🌬️", sachet: "🧂", drops: "💧", cream: "🧴" };

// The pharmacy's own photo (`image`) if it added one, then the catalog photo, then an icon for the form
export default function MedicineImage({ medicine, image, size = 160 }) {
  const src = image || medicine.image;
  if (src) {
    return (
      <span className="med-img">
        {/* photos pharmacies upload are already small, so Next.js doesn't need to resize them */}
        <Image src={src} alt={medicine.brand} width={size} height={size} unoptimized={src.startsWith("data:")} />
      </span>
    );
  }
  return (
    <span className="med-img placeholder" aria-hidden="true">
      {FORM_ICON[medicine.form] ?? "💊"}
    </span>
  );
}