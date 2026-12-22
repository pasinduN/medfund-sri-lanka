// Shown by the service worker when there's no internet and the page wasn't saved before.
// It has no language switch (that needs the internet), so it says the same thing in all three.
export const metadata = {
  title: "Offline — MedFund Sri Lanka",
};

const TEXT = [
  { lang: "si", h: "අන්තර්ජාල සම්බන්ධතාවය නෑ", p: "ඔබ කලින් බලපු පිටු තාමත් බලන්න පුළුවන්. Order කරන්න, පරිත්‍යාග කරන්න සහ ලොග් වෙන්න අන්තර්ජාලය ඕන." },
  { lang: "ta", h: "இணைய இணைப்பு இல்லை", p: "நீங்கள் முன்பு பார்த்த பக்கங்களை இன்னும் பார்க்கலாம். ஆர்டர் செய்ய, நன்கொடை அளிக்க, உள்நுழைய இணையம் தேவை." },
  { lang: "en", h: "You're offline", p: "Pages you opened before still work. Ordering, donating and logging in need the internet." },
];

export default function OfflinePage() {
  return (
    <div className="wrap offline-page">
      <div className="offline-icon" aria-hidden="true">📶</div>
      {TEXT.map((x) => (
        <section key={x.lang} lang={x.lang}>
          <h2>{x.h}</h2>
          <p>{x.p}</p>
        </section>
      ))}
      <a className="btn btn-blue" href="/">↻ Try again · නැවත උත්සාහ කරන්න · மீண்டும் முயல்க</a>
    </div>
  );
}