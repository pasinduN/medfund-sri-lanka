import PharmacyPublicView from "@/components/pharmacy/PharmacyPublicView";

export const metadata = {
  title: "Pharmacy — MedFund Sri Lanka",
};

export default async function PharmacyPublicPage({ params }) {
  const { id } = await params;
  return <PharmacyPublicView id={id} />;
}