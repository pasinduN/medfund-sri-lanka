// Demo reviews until the backend is ready. The people and words are made up.
export const DEMO_REVIEWS = [
  { id: "r1", pharmacyId: "ph1", orderId: "o-old-1", userId: null, userName: "Nimali P.", stars: 5, text: "They had Clexane when no other pharmacy did. Delivered the next morning.", date: "2026-11-20", status: "shown" },
  {
    id: "r2", pharmacyId: "ph1", orderId: "o-old-2", userId: null, userName: "Ruwan S.", stars: 4, text: "Good service, but took a while to answer the phone.", date: "2026-11-26", status: "shown",
    reply: { text: "Thank you, Ruwan. We have added a second phone line.", date: "2026-11-27" },
  },
  { id: "r3", pharmacyId: "ph1", orderId: "o-old-3", userId: null, userName: "Fathima R.", stars: 5, text: "The pharmacist explained how to take the medicine clearly.", date: "2026-12-05", status: "shown" },
  { id: "r4", pharmacyId: "ph2", orderId: "o-old-4", userId: null, userName: "Kasun D.", stars: 4, text: "Open at 2 a.m. when my son had a fever. Very helpful.", date: "2026-11-15", status: "shown" },
  { id: "r5", pharmacyId: "ph2", orderId: "o-old-5", userId: null, userName: "Shalini M.", stars: 3, text: "Had what I needed, but the price was a little higher than other places.", date: "2026-12-01", status: "shown" },
];