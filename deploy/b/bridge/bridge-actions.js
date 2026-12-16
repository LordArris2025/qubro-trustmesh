// The reads this site shares with other agent sites through its action bridge (frame on this origin, no page).
import { Rates } from "../rates.js";

class BridgeActions {
  static registerActions(actions) {
    actions.register({
      name: "get_rate",
      description: "Returns the delivery price in MYR for one parcel of Harbor Freight Express, computed from the site's rate card. Changes nothing. Call it with the weight in kg before stating any price. Returns {ok, price, currency, weightKg} or {ok: false, reason}.",
      effect: "read",
      availability: "bridge",
      callerOrigins: ["*"],
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["weightKg"],
        properties: { weightKg: { type: "number", minimum: 1, maximum: 30, description: "Parcel weight in kg, from the request." } },
      },
      execute: (args) => Rates.priceFor(args.weightKg),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
