import { rpsGasTestKitOnSummarySubmit } from "../rpsGasTestKitOnSummarySubmit";

jest.mock("../../../../plugins/engine/models/submission", () => ({
  FeesModel: () => ({ total: 5280 }),
}));
jest.mock("../../../../utils/correlationId", () => ({
  getOrCreateCorrelationId: () => "uuid",
}));

const address = (line: string) => ({
  address: line,
  postcode: "AB1 2CD",
  udprn: "1",
});

const submit = async (state: Record<string, any>) => {
  const storeGtk = jest.fn(async (_data: unknown) => ({ success: true }));
  const request: any = {
    logger: { trace: jest.fn() },
    service: {
      getServices: () => ({
        gasTestKitApiService: { storeGtk },
        cacheService: { isStateFrozen: async () => false },
      }),
    },
  };

  await rpsGasTestKitOnSummarySubmit(request, { model: {} as any, state });

  return storeGtk.mock.calls[0][0] as any;
};

describe("rpsGasTestKitOnSummarySubmit addresses", () => {
  const property = { propertyAddress_selectedAddress: address("1 Property") };

  test("treats null or empty-object addresses as unselected and uses the fallback", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
      kitAddress_selectedAddress: {},
      resultAddress_selectedAddress: null,
      kitFirstName: null,
      resultsFirstName: null,
    });

    expect(data.kitRecipientAddress.fullAddress).toBe("1 Property");
    expect(data.resultsRecipientAddress.fullAddress).toBe("1 Property");
  });

  test("sends empty address details when nothing is selected", async () => {
    const data = await submit({ propertyAddress_selectedAddress: null });

    expect(data.measurementAddress).toEqual({
      fullAddress: "",
      postcode: "",
      udprn: "00000000",
    });
  });

  test("sends the edited copy, not the measurement address, after a prefill", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
      kitAddress_selectedAddress: address("2 Edited Kit"),
      resultAddress_selectedAddress: address("3 Edited Result"),
    });

    expect(data.measurementAddress.fullAddress).toBe("1 Property");
    expect(data.kitRecipientAddress.fullAddress).toBe("2 Edited Kit");
    expect(data.resultsRecipientAddress.fullAddress).toBe("3 Edited Result");
  });

  test("sends the edited recipient copies, not the customer's name, after a prefill", async () => {
    const data = await submit({
      ...property,
      firstName: "Customer",
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
      kitFirstName: "EditedKit",
      resultsFirstName: "EditedResults",
    });

    expect(data.customer.firstName).toBe("Customer");
    expect(data.kitRecipient.firstName).toBe("EditedKit");
    expect(data.resultsRecipient.firstName).toBe("EditedResults");
  });

  test("falls back to the customer's name when nothing was copied", async () => {
    const data = await submit({
      ...property,
      firstName: "Customer",
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
    });

    expect(data.kitRecipient.firstName).toBe("Customer");
    expect(data.resultsRecipient.firstName).toBe("Customer");
  });

  test("falls back to the measurement address when nothing was copied", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
    });

    expect(data.kitRecipientAddress.fullAddress).toBe("1 Property");
    expect(data.resultsRecipientAddress.fullAddress).toBe("1 Property");
  });

  test("sends results to the kit address when the user confirmed that", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: false,
      resultAddressConfirmation: false,
      kitResultsConfirmation: true,
      kitAddress_selectedAddress: address("2 Kit"),
    });

    expect(data.resultsRecipientAddress.fullAddress).toBe("2 Kit");
  });

  test("sends the edited results copy after the kit address was confirmed for results", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: false,
      resultAddressConfirmation: false,
      kitResultsConfirmation: true,
      kitFirstName: "Kit",
      kitAddress_selectedAddress: address("2 Kit"),
      resultsFirstName: "EditedResults",
      resultAddress_selectedAddress: address("3 Edited Result"),
    });

    expect(data.kitRecipientAddress.fullAddress).toBe("2 Kit");
    expect(data.resultsRecipientAddress.fullAddress).toBe("3 Edited Result");
    expect(data.resultsRecipient.firstName).toBe("EditedResults");
  });

  test("sends a separately entered results address", async () => {
    const data = await submit({
      ...property,
      kitAddressConfirmation: false,
      resultAddressConfirmation: false,
      kitResultsConfirmation: false,
      kitAddress_selectedAddress: address("2 Kit"),
      resultAddress_selectedAddress: address("3 Result"),
    });

    expect(data.resultsRecipientAddress.fullAddress).toBe("3 Result");
  });
});
