// Delivered orders a customer can review. Only people who bought from a pharmacy can rate it.
// TODO (Commit 30): read these from the real order store instead of this demo list
const DEMO_DELIVERED_ORDERS = [
  { id: "o-demo-1", userId: "u1", pharmacyId: "ph1", deliveredOn: "2026-12-02" },
  { id: "o-demo-2", userId: "u1", pharmacyId: "ph2", deliveredOn: "2026-12-09" },
];

export const deliveredOrders = (userId, pharmacyId) =>
  DEMO_DELIVERED_ORDERS.filter((o) => o.userId === userId && o.pharmacyId === pharmacyId);