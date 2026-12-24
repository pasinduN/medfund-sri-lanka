import { Suspense } from "react";
import Link from "next/link";
import DonorDirectory from "@/components/DonorDirectory";
import T from "@/components/T";
import { getDonors, getPatients } from "@/lib/api";

export const metadata = {
  title: "Donor directory — MedFund Sri Lanka",
};

export default async function DonorsPage() {
  const [donors, patients] = await Promise.all([getDonors(), getPatients()]);

  return (
    <section>
      <div className="wrap">
        <Link className="backbtn" href="/" style={{ marginBottom: 18 }}><T k="back_home" /></Link>
        <div className="sec-head">
          <div>
            <h2><T k="dir_title" /></h2>
            <span className="si">දායක නාමාවලිය · நன்கொடையாளர் பட்டியல்</span>
          </div>
          <Link className="btn btn-blue" href="/register-donor"><T k="reg_donor_btn" /></Link>
        </div>

        {/* useSearchParams needs a Suspense boundary so the rest of the page can be prerendered */}
        <Suspense fallback={<div className="empty">Loading donors…</div>}>
          <DonorDirectory donors={donors} patients={patients} />
        </Suspense>

        <p className="legal" style={{ marginTop: 16 }}>
          <T k="dir_legal" />
        </p>
      </div>
    </section>
  );
}