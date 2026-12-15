import Checkout from "@/components/pharmacy/Checkout";

export const metadata = {
  title: "Checkout — MedFund Sri Lanka",
};

// ?buy=m01&qty=2 is "Buy now": check out just that medicine, without using the cart
export default async function CheckoutPage({ params, searchParams }) {
  const { pharmacyId } = await params;
  const { buy, qty } = await searchParams;
  const buyNow = typeof buy === "string" ? { medicineId: buy, qty: Number(qty) || 1 } : null;
  return <Checkout pharmacyId={pharmacyId} buyNow={buyNow} />;
}