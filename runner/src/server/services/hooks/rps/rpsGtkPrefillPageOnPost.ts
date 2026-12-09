import type { HookState, PrefillHook, PrefillPatch } from "../types";

const ADDRESS_SUFFIXES = [
  "_selectedAddress",
  "_matchedAddress",
  "_isCorrectAddress",
  "_hasMatchedAddress",
] as const;

/**
 * Copies the namespaced address keys of one address type to another. The values
 * are copied, not linked, so later edits to either address stay independent.
 */
const copyAddress = (
  state: Readonly<HookState>,
  from: string,
  to: string
): PrefillPatch =>
  Object.fromEntries(
    ADDRESS_SUFFIXES.filter(
      (suffix) => state[`${from}${suffix}`] !== undefined
    ).map((suffix) => [`${to}${suffix}`, state[`${from}${suffix}`]])
  );

const RECIPIENT_FIELDS = [
  ["title", "Title"],
  ["firstName", "FirstName"],
  ["lastName", "LastName"],
] as const;

/**
 * Copies a name into a recipient's name fields (`kit*` or `results*`), taken
 * from the customer or from another recipient. The values are copied, not
 * linked, so the recipient can later be edited independently.
 */
const copyRecipient = (
  state: Readonly<HookState>,
  from: "customer" | "kit",
  to: "kit" | "results"
): PrefillPatch =>
  Object.fromEntries(
    RECIPIENT_FIELDS.map(([customerKey, suffix]) => [
      `${to}${suffix}`,
      state[from === "customer" ? customerKey : `${from}${suffix}`],
    ])
  );

/**
 * Reducer for the gas test kit's prefill pages. Runs after the page's answers
 * are saved, so `state` already contains the yes/no answers.
 */
export const rpsGtkPrefillPageOnPost: PrefillHook = async (
  _request,
  { state, event }
) => {
  if (!event) return {};

  switch (event.type) {
    case "submitted":
      return reduceSubmitted(state, event.pagePath);
    default: {
      const unreachable: never = event.type;
      return unreachable;
    }
  }
};

const reduceSubmitted = (
  state: Readonly<HookState>,
  pagePath: string
): PrefillPatch => {
  switch (pagePath) {
    case "/kit-details":
      return {
        ...(state["kitAddressConfirmation"] === true && {
          ...copyAddress(state, "propertyAddress", "kitAddress"),
          ...copyRecipient(state, "customer", "kit"),
        }),
        ...(state["resultAddressConfirmation"] === true && {
          ...copyAddress(state, "propertyAddress", "resultAddress"),
          ...copyRecipient(state, "customer", "results"),
        }),
      };
    case "/kit-address-results-confirm":
      return state["kitResultsConfirmation"] === true
        ? {
            ...copyAddress(state, "kitAddress", "resultAddress"),
            ...copyRecipient(state, "kit", "results"),
          }
        : {};
    default:
      return {};
  }
};
