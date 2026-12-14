import OfferDetail from "@/components/pharmacy/OfferDetail";

export const metadata = {
  title: "Medicine — MedFund Sri Lanka",
};

// /medicines/m01/ph1 → Panadol 500 mg at Lotus Pharmacy
export default async function OfferPage({ params }) {
  const { medicineId, pharmacyId } = await params;
  return <OfferDetail medicineId={medicineId} pharmacyId={pharmacyId} />;
}