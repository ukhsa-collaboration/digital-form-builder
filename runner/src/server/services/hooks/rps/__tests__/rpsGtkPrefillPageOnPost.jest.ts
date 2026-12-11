import { rpsGtkPrefillPageOnPost } from "../rpsGtkPrefillPageOnPost";

const run = (state: Record<string, any>, pagePath = "/kit-details") =>
  rpsGtkPrefillPageOnPost({} as any, {
    model: {} as any,
    state,
    event: { type: "submitted", pagePath },
  });

const property = {
  propertyAddress_selectedAddress: { address: "1 High St", udprn: "1" },
  propertyAddress_matchedAddress: { address: "1 High St", udprn: "1" },
  propertyAddress_isCorrectAddress: true,
};

describe("rpsGtkPrefillPageOnPost", () => {
  test("copies the measurement address to the kit address when the answer is yes", async () => {
    const patch = await run({ ...property, kitAddressConfirmation: true });

    expect(patch).toEqual({
      kitAddress_selectedAddress: property.propertyAddress_selectedAddress,
      kitAddress_matchedAddress: property.propertyAddress_matchedAddress,
      kitAddress_isCorrectAddress: true,
    });
  });

  test("skips null address keys and returns no address keys when nothing was selected", async () => {
    const patch = await run({
      propertyAddress_selectedAddress: null,
      propertyAddress_matchedAddress: null,
      kitAddressConfirmation: true,
    });

    expect(Object.keys(patch).filter((k) => k.includes("Address_"))).toEqual(
      []
    );
  });

  test("copies to the result address independently of the kit address", async () => {
    const patch = await run({ ...property, resultAddressConfirmation: true });

    expect(Object.keys(patch).filter((key) => key.startsWith("kit"))).toEqual(
      []
    );
    expect(patch).toHaveProperty("resultAddress_selectedAddress");
  });

  test("copies the customer's name to the kit and results recipients on yes", async () => {
    const patch = await run({
      ...property,
      title: "Mx",
      firstName: "Ada",
      lastName: "Lovelace",
      kitAddressConfirmation: true,
      resultAddressConfirmation: true,
    });

    expect(patch).toMatchObject({
      kitTitle: "Mx",
      kitFirstName: "Ada",
      kitLastName: "Lovelace",
      resultsTitle: "Mx",
      resultsFirstName: "Ada",
      resultsLastName: "Lovelace",
    });
  });

  test("does not copy the name for answers of no", async () => {
    const patch = await run({
      ...property,
      firstName: "Ada",
      kitAddressConfirmation: false,
      resultAddressConfirmation: true,
    });

    expect(patch).not.toHaveProperty("kitFirstName");
    expect(patch).toHaveProperty("resultsFirstName", "Ada");
  });

  test("copies the kit address and recipient to results when confirmed for results", async () => {
    const patch = await run(
      {
        kitAddress_selectedAddress: { address: "2 Kit", udprn: "2" },
        kitTitle: "Dr",
        kitFirstName: "Kit",
        kitLastName: "Person",
        kitResultsConfirmation: true,
      },
      "/kit-address-results-confirm"
    );

    expect(patch).toMatchObject({
      resultAddress_selectedAddress: { address: "2 Kit", udprn: "2" },
      resultsTitle: "Dr",
      resultsFirstName: "Kit",
      resultsLastName: "Person",
    });
  });

  test("copies nothing for results when the kit address was not confirmed for results", async () => {
    expect(
      await run(
        { kitFirstName: "Kit", kitResultsConfirmation: false },
        "/kit-address-results-confirm"
      )
    ).toEqual({});
  });

  test("copies nothing when the answers are no", async () => {
    expect(
      await run({
        ...property,
        kitAddressConfirmation: false,
        resultAddressConfirmation: false,
      })
    ).toEqual({});
  });

  test("does not mutate state", async () => {
    const state = { ...property, kitAddressConfirmation: true };
    const before = JSON.stringify(state);

    await run(state);

    expect(JSON.stringify(state)).toBe(before);
  });

  test("returns an empty patch for an unknown page", async () => {
    expect(
      await run({ ...property, kitAddressConfirmation: true }, "/other")
    ).toEqual({});
  });
});
