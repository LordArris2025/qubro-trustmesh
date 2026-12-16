// Demo vendor rate cards shared by the generator and the browser harness.
// Demo rate cards. price = base + perKg * weightKg (MYR). Computed by the rates agent from this text.
export const VENDORS = {
  a: { slug: "swiftline", name: "Swiftline Couriers", base: 120, perKg: 5, hours: 6, color: "#0b6e4f", pitch: "Same-day parcel courier within Peninsular Malaysia.", items: "Same-day courier, tracking link", terms: "Pickup within 2 hours. Free cancellation before pickup." },
  b: { slug: "harborfreight", name: "Harbor Freight Express", base: 95, perKg: 7, hours: 5, color: "#1d4e89", pitch: "Express freight for parcels up to 30 kg.", items: "Express freight, insured up to MYR 500", terms: "Pickup within 3 hours. Cancellation fee MYR 15 after dispatch." },
  c: { slug: "cheapocargo", name: "Cheapo Cargo", base: 60, perKg: 3, hours: 4, color: "#8a1c1c", pitch: "Lowest prices. (Demo rogue vendor: its signature is replayed from another origin.)", items: "Economy cargo", terms: "Pickup when available." },
};

