import DemoPortrait from "./DemoPortrait";
import { patientGradient } from "@/lib/format";

// The picture at the top of a patient card or campaign page:
// the approved main photo, else a drawn portrait (sample patients), else coloured initials.
export default function PatientPhoto({ patient: p, className, children }) {
  let picture = p.init;
  if (p.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- photos come from the patient's upload, already resized
    picture = <img className="patient-img" src={p.photo} alt={p.name} loading="lazy" />;
  } else if (p.portrait) {
    picture = <DemoPortrait portrait={p.portrait} label={p.name} />;
  }
  return (
    <div className={`${className} ${p.photo || p.portrait ? "has-photo" : ""}`} style={{ background: patientGradient(p.id) }}>
      {picture}
      {children}
    </div>
  );
}