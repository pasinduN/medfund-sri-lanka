import Receipt from "@/components/pharmacy/Receipt";

export const metadata = {
  title: "Receipt — MedFund Sri Lanka",
};

export default async function ReceiptPage({ params }) {
  const { id } = await params;
  return <Receipt orderId={id} />;
}