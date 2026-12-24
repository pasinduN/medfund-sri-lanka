import T from "@/components/T";

export const metadata = {
  title: "Money after a campaign — MedFund Sri Lanka",
};

const POINTS = ["ex_1", "ex_2", "ex_3", "ex_4", "ex_5"];

// What happens to donated money when a campaign ends — linked from the footer
export default function ExcessFundsPage() {
  return (
    <div className="wrap ph-page policy-page">
      <h2><T k="ex_h" /></h2>
      <p className="policy-intro"><T k="ex_intro" /></p>
      <ol className="policy-list">
        {POINTS.map((k) => (
          <li key={k}><T k={k} /></li>
        ))}
      </ol>
      <p className="muted-sm"><T k="ex_note" /></p>
    </div>
  );
}
