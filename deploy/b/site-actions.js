// Registers this site's operations with the agent runtime (agent-manifest.json: actions.module).
// Only the names in actions.agentTools become model tools, called website_<name>.
import { Rates } from "./rates.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_rate",
      description: "Returns the delivery price in MYR for one parcel of Harbor Freight Express, computed from the site's rate card. Changes nothing. Call it with the weight in kg before stating any price. Returns {ok, price, currency, weightKg} or {ok: false, reason}.",
      effect: "read",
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

export const registerActions = SiteActions.registerActions;
