import { Suspense } from "react";
import ProfileView from "@/components/ProfileView";

export const metadata = {
  title: "My profile — MedFund Sri Lanka",
};

export default function ProfilePage() {
  return (
    <section>
      <div className="wrap profile">
        {/* the profile reads ?focus= from the address, which is only known in the browser */}
        <Suspense fallback={<div className="panel profile-loading" aria-busy="true" />}>
          <ProfileView />
        </Suspense>
      </div>
    </section>
  );
}