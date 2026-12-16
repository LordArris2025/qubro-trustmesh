// Rate card and pricing rule of Harbor Freight Express. One source for the page action and the bridge action.
export class Rates {
  static CURRENCY = "MYR";
  static BASE = 95;
  static PER_KG = 7;
  static MIN_KG = 1;
  static MAX_KG = 30;

  /**
   * Price one parcel. Refuses by returning, never by throwing.
   * :param weightKg: Parcel weight in kg.
   * :return: {ok: true, price, currency, weightKg} or {ok: false, reason, field}.
   */
  static priceFor(weightKg) {
    if (typeof weightKg !== "number" || !Number.isFinite(weightKg)) return { ok: false, reason: "Weight must be a number of kg.", field: "weightKg" };
    if (weightKg < Rates.MIN_KG || weightKg > Rates.MAX_KG) return { ok: false, reason: "Weight must be from " + Rates.MIN_KG + " to " + Rates.MAX_KG + " kg.", field: "weightKg" };
    return { ok: true, price: Rates.BASE + Rates.PER_KG * weightKg, currency: Rates.CURRENCY, weightKg };
  }
}
