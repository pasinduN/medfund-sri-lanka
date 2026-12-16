// Where each notification takes you when it's clicked.
// Add a line here when you add a new notification type.
const LINKS = {
  // pharmacy owner
  new_order: () => "/pharmacy/orders",
  order_cancelled: () => "/pharmacy/orders",
  new_review: () => "/pharmacy/reviews",
  pharmacy_verified: () => "/pharmacy",
  pharmacy_rejected: () => "/pharmacy",
  pharmacy_suspended: () => "/pharmacy",
  pharmacy_restored: () => "/pharmacy",
  catalog_added: () => "/pharmacy/stock",
  catalog_dismissed: () => "/pharmacy/stock",
  new_question: () => "/pharmacy/questions",

  // customer
  order_accepted: (p) => `/orders/${p.id}`,
  order_rejected: () => "/orders",
  order_ready: (p) => `/orders/${p.id}`,
  order_on_the_way: (p) => `/orders/${p.id}`,
  order_completed: (p) => `/orders/${p.id}`,
  question_answered: (p) => `/medicines/${p.medicineId}/${p.pharmacyId}#qa`,
  review_reply: (p) => (p.pharmacyId ? `/pharmacies/${p.pharmacyId}#reviews` : "/orders"),

  // admin
  new_pharmacy: () => "/admin/pharmacies",
  catalog_request: () => "/admin/pharmacies",
};

// Returns the page for a notification, or null when it has nowhere to go
export function notificationHref(note) {
  const link = LINKS[note?.type];
  return link ? link(note.params ?? {}) : null;
}