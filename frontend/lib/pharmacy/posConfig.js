// POS API settings, kept apart from the code so the public API page can show them too
export const POS_API = {
  version: "v1",
  stockPath: "/api/v1/pos/stock",
  maxItems: 2000,
  // TODO: enforce on the server: 60 requests a minute per key
  rateLimitPerMinute: 60,
};