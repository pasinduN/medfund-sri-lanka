// A simple drawn portrait for the sample patients, so the demo never shows a real person's face.
// Real campaigns use the photo the patient uploads instead.
const HAIR = {
  short: (c) => <path d="M150 112c0-30 22-50 50-50s50 20 50 50c-6-14-24-22-50-22s-44 8-50 22z" fill={c} />,
  grey: (c) => <path d="M152 108c2-26 22-44 48-44s46 18 48 44c-8-10-26-16-48-16s-40 6-48 16z" fill={c} />,
  long: (c) => (
    <path d="M146 120c0-34 24-58 54-58s54 24 54 58v62c-10 6-18 8-24 8v-70c-6-10-18-16-30-16s-24 6-30 16v70c-6 0-14-2-24-8z" fill={c} />
  ),
  bun: (c) => (
    <>
      <circle cx="200" cy="56" r="17" fill={c} />
      <path d="M150 116c0-32 22-52 50-52s50 20 50 52c-8-16-26-24-50-24s-42 8-50 24z" fill={c} />
    </>
  ),
  pigtails: (c) => (
    <>
      <circle cx="146" cy="126" r="15" fill={c} />
      <circle cx="254" cy="126" r="15" fill={c} />
      <path d="M152 116c0-30 22-50 48-50s48 20 48 50c-8-14-26-22-48-22s-40 8-48 22z" fill={c} />
    </>
  ),
  hijab: (c) => (
    <path d="M200 58c-34 0-58 26-58 60v44c0 18 8 34 22 44h72c14-10 22-26 22-44v-44c0-34-24-60-58-60zm0 26c22 0 38 18 38 40s-16 46-38 46-38-24-38-46 16-40 38-40z" fill={c} />
  ),
};

export default function DemoPortrait({ portrait, label }) {
  const { skin, hair, hairColor, shirt, bg } = portrait;
  return (
    <svg className="demo-portrait" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label}>
      <rect width="400" height="300" fill={bg} />
      <circle cx="200" cy="150" r="118" fill="#fff" opacity=".45" />
      {hair === "long" && HAIR.long(hairColor)}
      {/* shoulders and neck */}
      <path d="M90 300c6-58 50-92 110-92s104 34 110 92z" fill={shirt} />
      <rect x="184" y="168" width="32" height="46" rx="14" fill={skin} />
      {/* head */}
      <ellipse cx="200" cy="128" rx="42" ry="48" fill={skin} />
      {hair !== "long" && HAIR[hair]?.(hairColor)}
    </svg>
  );
}