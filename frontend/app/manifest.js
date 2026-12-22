// The web app manifest: lets phones install MedFund like an app (served at /manifest.webmanifest)
export default function manifest() {
  return {
    name: "MedFund Sri Lanka",
    short_name: "MedFund",
    description: "Verified medical fundraising, blood and organ donors, and medicines from verified pharmacies.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#186692",
    lang: "en",
    categories: ["medical", "health"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // long-press the app icon on Android to jump straight to these
    shortcuts: [
      { name: "Find medicines", url: "/medicines", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Blood donors", url: "/donors", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "My orders", url: "/orders", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}