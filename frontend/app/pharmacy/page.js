import { Suspense } from "react";
import PharmacyDashboard from "@/components/pharmacy/PharmacyDashboard";

export const metadata = {
  title: "My pharmacy — MedFund Sri Lanka",
};

export default function PharmacyPage() {
  // the dashboard reads ?focus= from the address, which is only known in the browser
  return (
    <Suspense fallback={null}>
      <PharmacyDashboard />
    </Suspense>
  );
}