import OrderDetail from "@/components/pharmacy/OrderDetail";

export const metadata = {
  title: "Order — MedFund Sri Lanka",
};

export default async function OrderPage({ params }) {
  const { id } = await params;
  return <OrderDetail orderId={id} />;
}