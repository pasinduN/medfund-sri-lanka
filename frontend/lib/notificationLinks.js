// Admin page, the tab to open, and the item to scroll to and light up (if we know it)
const admin = (tab, focus) => `/admin?tab=${tab}${focus ? `&focus=${encodeURIComponent(focus)}` : ""}`;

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

  // patient (the family running a campaign)
  blood_offer: (p) => `/profile?focus=${p.id ? `offer-${p.id}` : "offers"}`,
  organ_offer_patient: () => "/profile?focus=offers",
  close_sent: () => "/profile?focus=campaign",
  close_approved: () => "/profile?focus=campaign",
  close_rejected: () => "/profile?focus=campaign",
  admin_paused: () => "/profile?focus=campaign",
  admin_resumed: () => "/profile?focus=campaign",
  admin_closed: () => "/profile?focus=campaign",
  goal_reached: () => "/profile?focus=campaign",
  payout_hospital: (p) => `/profile?focus=${p.id ? `payout-${p.id}` : "campaign"}`,
  payout_pharmacy: (p) => `/profile?focus=${p.id ? `payout-${p.id}` : "campaign"}`,
  payout_rejected: (p) => `/profile?focus=${p.id ? `payout-${p.id}` : "campaign"}`,
  medicine_confirm: (p) => `/profile?focus=${p.id ? `visit-${p.id.split("-").pop()}` : "campaign"}`,
  deadline_soon: () => "/profile?focus=campaign",
  deadline_closed: () => "/profile?focus=campaign",
  extension_approved: () => "/profile?focus=campaign",
  extension_rejected: () => "/profile?focus=campaign",
  milestone: () => "/profile?focus=campaign",

  // donor
  help_request: (p) => `/patients/${p.patientId}#help`,
  help_request_urgent: (p) => `/patients/${p.patientId}#help`,
  // asked for someone without a campaign: the notification itself carries the number
  help_ask: (p) => (p.patientId ? `/patients/${p.patientId}#help` : "/notifications"),
  help_ask_urgent: (p) => (p.patientId ? `/patients/${p.patientId}#help` : "/notifications"),
  donor_verified: () => "/profile?focus=donor",
  donor_rejected: () => "/profile?focus=donor",
  donor_suspended: () => "/profile?focus=donor",
  donor_restored: () => "/profile?focus=donor",
  donor_removed: () => "/profile?focus=donor",
  reward_tier: () => "/profile?focus=donor",
  donation_logged: () => "/profile?focus=donor",
  donation_logged_blood: () => "/profile?focus=donor",

  // admin — ?tab= opens the right tab on the admin page
  // older notifications only carry a name, so the card is found by name instead
  new_application: (p) => admin("patients", p.id ?? (p.name && `app-name:${p.name}`)),
  close_request_admin: (p) => admin("patients", p.id ? `close-${p.id}` : p.name && `close-name:${p.name}`),
  new_donor: (p) => admin("donors", p.id ? `donor-${p.id}` : p.name && `donor-name:${p.name}`),
  new_pharmacy: (p) => admin("pharmacies", p.id ? `pharmacy-${p.id}` : p.name && `pharmacy-name:${p.name}`),
  catalog_request: () => admin("pharmacies", "catalog"),
  payout_request: (p) => admin("patients", p.id ? `payout-${p.id}` : "payouts"),
  credit_used: (p) => admin("patients", p.id ? `settle-${p.id}` : "payouts"),
  credit_mismatch: (p) => admin("patients", p.id ? `settle-${p.id}` : "payouts"),
  extension_request: (p) => admin("patients", p.id && `ext-${p.id}`),
  organ_offer: (p) => admin("patients", p.id ? `organ-${p.id}` : "organ-offers"),
};

// Returns the page for a notification, or null when it has nowhere to go
export function notificationHref(note) {
  const link = LINKS[note?.type];
  return link ? link(note.params ?? {}) : null;
}