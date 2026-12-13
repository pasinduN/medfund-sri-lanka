import PharmacyList from "@/components/pharmacy/PharmacyList";

export const metadata = {
  title: "Pharmacies — MedFund Sri Lanka",
};

// ?district=Galle opens the list already filtered, so other pages and apps can link to it
export default async function PharmaciesPage({ searchParams }) {
  const { district } = await searchParams;
  return <PharmacyList initialDistrict={typeof district === "string" ? district : ""} />;
}
