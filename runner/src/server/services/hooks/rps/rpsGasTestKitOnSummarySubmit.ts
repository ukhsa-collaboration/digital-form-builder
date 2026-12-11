import { getOrCreateCorrelationId } from "server/utils/correlationId";
import { resolveSelectedAddress } from "server/plugins/engine/utils/addressUtils";
import { ControllerError } from "server/plugins/engine/errors";
import { FeesModel } from "server/plugins/engine/models/submission";
import { Hook } from "../types";
import { StoreGtkData } from "@xgovformbuilder/model";

const toAddressDetails = (
  address?: { address?: string; postcode?: string } | null
) => ({
  fullAddress: address?.address ?? "",
  postcode: address?.postcode ?? "",
  udprn: "00000000",
});

// Cached state can hold nulls or empty objects (e.g. from Redis), so an address
// without a usable address line is treated as not selected.
const selectedAddress = (
  state: Record<string, unknown>,
  addressType: string
) => {
  const address = resolveSelectedAddress(state, addressType);
  return typeof address?.address === "string" && address.address !== ""
    ? address
    : undefined;
};

const isMissing = (value: unknown) => value === undefined || value === null;

/**
 * The hook for the on submit event within the headless summary page
 * for the radon home gas test kit form
 * @param request
 * @param context
 */
export const rpsGasTestKitOnSummarySubmit: Hook<void> = async (
  request,
  context
) => {
  const { gasTestKitApiService, cacheService } = request.service.getServices(
    "gasTestKitApiService",
    "cacheService"
  );

  if (await cacheService.isStateFrozen(request)) {
    throw new ControllerError("state is frozen", {
      code: 500,
    });
  }

  const { model, state } = context;

  const feesModel = FeesModel(model, state);

  if (!feesModel) {
    throw new ControllerError("cannot calculate purchase amount", {
      code: 500,
    });
  }

  const customer: StoreGtkData["customer"] = {
    title: state["title"],
    firstName: state["firstName"],
    lastName: state["lastName"],
    email: state["emailAddress"],
  };

  const customerRecipentDetails = {
    title: state["title"],
    firstName: state["firstName"],
    lastName: state["lastName"],
  };

  const measurementAddress = selectedAddress(state, "propertyAddress");

  const kitSameAsProperty = state["kitAddressConfirmation"] === true;
  const resultsSameAsProperty = state["resultAddressConfirmation"] === true;
  const resultsSameAsKit = state["kitResultsConfirmation"] === true;

  const recipientFromState = (prefix: "kit" | "results") => ({
    title: state[`${prefix}Title`],
    firstName: state[`${prefix}FirstName`],
    lastName: state[`${prefix}LastName`],
  });

  // The prefill page copies the customer's name and the measurement address
  // into the kit and result recipient on "yes", so those copies may since have
  // been edited on the summary page. The fallbacks cover sessions saved before
  // the copy existed.
  const kitRecipient: StoreGtkData["kitRecipient"] =
    kitSameAsProperty && isMissing(state["kitFirstName"])
      ? customerRecipentDetails
      : recipientFromState("kit");

  const kitRecipientAddress =
    selectedAddress(state, "kitAddress") ??
    (kitSameAsProperty ? measurementAddress : undefined);

  const resultsFollowKit = !kitSameAsProperty && resultsSameAsKit;

  // Results fields are set by a prefill copy or by the user. The fallbacks
  // cover sessions saved before the copy existed.
  const resultsRecipient = ((): StoreGtkData["resultsRecipient"] => {
    if (!isMissing(state["resultsFirstName"])) {
      return recipientFromState("results");
    }
    if (resultsFollowKit) return kitRecipient;
    if (resultsSameAsProperty) return customerRecipentDetails;
    return recipientFromState("results");
  })();

  const resultsRecipientAddress = (() => {
    const own = selectedAddress(state, "resultAddress");
    if (own) return own;
    if (resultsFollowKit) return kitRecipientAddress;
    if (resultsSameAsProperty) return measurementAddress;
    return undefined;
  })();

  const uuid = getOrCreateCorrelationId(request);

  const data: StoreGtkData = {
    uuid,
    customer,
    measurementAddress: toAddressDetails(measurementAddress),
    kitRecipient,
    kitRecipientAddress: toAddressDetails(kitRecipientAddress),
    resultsRecipient,
    resultsRecipientAddress: toAddressDetails(resultsRecipientAddress),
    prevTestedAddress: state["testedBeforeYesNo"] === true,
    prevAboveActionLevel: state["bqmYesNo"] === true,
    remediationComplete: state["stepsToReduceYesNo"] === true,
    amount: feesModel.total,
  };

  request.logger.trace({ data }, "rpsGasTestKitOnSummarySubmit.data");

  const response = await gasTestKitApiService.storeGtk(data);

  if (!response.success) {
    throw new ControllerError("store gtk details failed", {
      code: 500,
    });
  }
};
