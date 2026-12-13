// Google Maps links that open the Maps app or a new tab. No API key or embedded map needed.

// rough box around Sri Lanka, to catch numbers pasted the wrong way round
const SRI_LANKA = { minLat: 5.8, maxLat: 10, minLng: 79.4, maxLng: 82 };

// Accepts "6.0535, 80.2210" or a Google Maps link that contains the numbers.
// Returns { lat, lng }, or an error key for the form.
export function parseLocation(text) {
  const match = String(text).match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!match) return { error: "ph_err_location" };
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (lat < SRI_LANKA.minLat || lat > SRI_LANKA.maxLat || lng < SRI_LANKA.minLng || lng > SRI_LANKA.maxLng) {
    return { error: "ph_err_location_sl" };
  }
  return { lat, lng };
}

export const formatLocation = (location) => (location ? `${location.lat}, ${location.lng}` : "");

// Without a pin we fall back to searching the name and address
function target(pharmacy) {
  if (pharmacy.location) return `${pharmacy.location.lat},${pharmacy.location.lng}`;
  return encodeURIComponent(`${pharmacy.name}, ${pharmacy.address}`);
}

export const mapsViewUrl = (pharmacy) => `https://www.google.com/maps/search/?api=1&query=${target(pharmacy)}`;

export const mapsDirectionsUrl = (pharmacy) => `https://www.google.com/maps/dir/?api=1&destination=${target(pharmacy)}`;