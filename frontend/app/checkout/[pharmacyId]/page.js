import Checkout from "@/components/pharmacy/Checkout";

export const metadata = {
  title: "Checkout — MedFund Sri Lanka",
};

export default async function CheckoutPage({ params }) {
  const { pharmacyId } = await params;
  return <Checkout pharmacyId={pharmacyId} />;
}