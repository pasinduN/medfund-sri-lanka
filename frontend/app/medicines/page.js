import MedicineSearch from "@/components/pharmacy/MedicineSearch";

export const metadata = {
  title: "Find a medicine — MedFund Sri Lanka",
};

const text = (value) => (typeof value === "string" ? value : "");

// ?q=panadol, ?m=m01 and ?district=Galle open the page already filled in,
// so other pages and apps can link straight to a search
export default async function MedicinesPage({ searchParams }) {
  const { q, m, district } = await searchParams;
  return <MedicineSearch initialQuery={text(q)} initialMedicine={text(m)} initialDistrict={text(district)} />;
}