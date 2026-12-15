// Delivered orders a customer can review. Only people who bought from a pharmacy can rate it.
import { allOrders } from "./orderStore";

// Two finished orders for Kamal (u1), so reviews can be tried before placing a real order
const DEMO_DELIVERED_ORDERS = [
  { id: "o-demo-1", userId: "u1", pharmacyId: "ph1", deliveredOn: "2026-12-02" },
  { id: "o-demo-2", userId: "u1", pharmacyId: "ph2", deliveredOn: "2026-12-09" },
];

export function deliveredOrders(userId, pharmacyId) {
  const completed = allOrders()
    .filter((o) => o.status === "completed")
    .map((o) => ({ id: o.id, userId: o.userId, pharmacyId: o.pharmacyId, deliveredOn: o.completedOn ?? o.placedOn }));
  return [...DEMO_DELIVERED_ORDERS, ...completed].filter((o) => o.userId === userId && o.pharmacyId === pharmacyId);
}