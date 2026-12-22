// While MedFund is a demo with made-up patients and pharmacies, search engines are asked
// not to list it. Change "disallow" to "allow" when the real site launches.
export default function robots() {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}