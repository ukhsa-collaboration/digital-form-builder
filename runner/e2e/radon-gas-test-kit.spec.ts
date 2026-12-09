import { test, expect, type Page } from "@playwright/test";
import {
  acceptTermsOnSummary,
  answerYesNo,
  answerYesNoAndContinue,
  clickBack,
  clickChangeLink,
  clickContinue,
  fillRecipientName,
  lookupAndConfirmAddress,
  type Person,
} from "./helpers";

// Uses the mock-mode runner configured in playwright.config.ts (mock address
// lookup, no real payment or submission). Journeys stop at the summary page.
const formPath = "/order-a-home-radon-gas-test-kit";
const propertyAddress = { postcode: "SW1A 2DY", building: "12" };
const kitAddress = { postcode: "SW1A 2DY", building: "18" };
const resultAddress = { postcode: "SW1A 2DY", building: "14" };

const applicant: Person = {
  title: "Ms",
  firstName: "Alex",
  lastName: "Taylor",
};
const applicantEmail = "alex.taylor@example.com";

async function startOrder(page: Page) {
  await page.goto(`${formPath}/gas-test-kit-start`);
  await expect(
    page.getByRole("heading", {
      name: "Order a home radon gas test kit",
      exact: true,
      level: 1,
    })
  ).toBeVisible();
  await page.getByRole("button", { name: /start/i }).click();
  await expect(page).toHaveURL(/gas-test-kit-property-address-postcode$/);
  await lookupAndConfirmAddress(page, propertyAddress);
}

async function fillYourDetails(page: Page) {
  await expect(page).toHaveURL(/\/your-details$/);
  await fillRecipientName(page, applicant);
  await page.getByLabel("Email address").fill(applicantEmail);
  await clickContinue(page);
}

test("orders a kit delivered, with results sent, to the measurement address", async ({
  page,
}) => {
  await startOrder(page);

  await expect(page).toHaveURL(/\/previous-test$/);
  await answerYesNoAndContinue(page, /tested this address before/, "No");

  await fillYourDetails(page);

  await expect(page).toHaveURL(/\/kit-details$/);
  await answerYesNo(page, /kit delivered to/, "Yes");
  await answerYesNoAndContinue(page, /results delivered to/, "Yes");
  await acceptTermsOnSummary(page);

  await expect(page.getByText(applicant.firstName).first()).toBeVisible();
  await expect(page.getByText(applicantEmail)).toBeVisible();
  await expect(page.locator(".govuk-error-summary")).toHaveCount(0);
});

test("orders a kit for a previously tested address and sees free test eligibility", async ({
  page,
}) => {
  await startOrder(page);

  await answerYesNoAndContinue(page, /tested this address before/, "Yes");
  await answerYesNoAndContinue(page, /level above the action level/, "Yes");
  await answerYesNoAndContinue(page, /taken any steps to reduce/, "Yes");

  await expect(page).toHaveURL(/\/free-test-eligibility$/);
  // click "Continue without a free retest" link
  await page
    .getByRole("link", { name: /Continue without a free retest/i })
    .click();

  await fillYourDetails(page);
  await expect(page).toHaveURL(/\/kit-details$/);
});

test("orders a kit delivered and reported to different addresses", async ({
  page,
}) => {
  const kitRecipient: Person = {
    title: "Mr",
    firstName: "Sam",
    lastName: "Jones",
  };
  const resultsRecipient: Person = {
    title: "Mrs",
    firstName: "Robin",
    lastName: "Smith",
  };

  await startOrder(page);
  await answerYesNoAndContinue(page, /tested this address before/, "No");
  await fillYourDetails(page);

  await expect(page).toHaveURL(/\/kit-details$/);
  await answerYesNo(page, /kit delivered to/, "No");
  await answerYesNoAndContinue(page, /results delivered to/, "No");

  await expect(page).toHaveURL(/\/kit-recipient$/);
  await fillRecipientName(page, kitRecipient);
  await clickContinue(page);
  await lookupAndConfirmAddress(page, kitAddress);

  await expect(page).toHaveURL(/\/kit-address-results-confirm$/);
  await answerYesNoAndContinue(page, /results/, "No");

  await expect(page).toHaveURL(/\/results-recipient$/);
  await fillRecipientName(page, resultsRecipient);
  await clickContinue(page);
  await lookupAndConfirmAddress(page, resultAddress);

  await acceptTermsOnSummary(page);
  await expect(page.getByText(kitRecipient.firstName).first()).toBeVisible();
  await expect(
    page.getByText(resultsRecipient.firstName).first()
  ).toBeVisible();
});

test.describe("back links", () => {
  test("walk back through the journey and keep answers", async ({ page }) => {
    await startOrder(page);
    await expect(page).toHaveURL(/\/previous-test$/);
    await answerYesNoAndContinue(page, /tested this address before/, "No");
    await expect(page).toHaveURL(/\/your-details$/);

    await clickBack(page);
    await expect(page).toHaveURL(/\/previous-test$/);
    await expect(
      page.getByRole("radio", { name: "No", exact: true })
    ).toBeChecked();

    await clickBack(page);
    await expect(page).toHaveURL(/address-confirm/);

    await clickBack(page);
    await expect(page).toHaveURL(/gas-test-kit-property-address-postcode/);
  });

  test("back from the free test eligibility page returns to the previous question", async ({
    page,
  }) => {
    await startOrder(page);
    await answerYesNoAndContinue(page, /tested this address before/, "Yes");
    await answerYesNoAndContinue(page, /level above the action level/, "Yes");
    await answerYesNoAndContinue(page, /taken any steps to reduce/, "Yes");
    await expect(page).toHaveURL(/\/free-test-eligibility$/);

    await clickBack(page);
    await expect(page).toHaveURL(/taken any steps|steps/i);
  });
});

test.describe("change links", () => {
  async function reachSummary(page: Page) {
    await startOrder(page);
    await answerYesNoAndContinue(page, /tested this address before/, "No");
    await fillYourDetails(page);
    await answerYesNo(page, /kit delivered to/, "Yes");
    await answerYesNoAndContinue(page, /results delivered to/, "Yes");
    await expect(page).toHaveURL(/\/summary$/);
  }

  test("changing an answer returns to the summary with the new value", async ({
    page,
  }) => {
    await reachSummary(page);

    await clickChangeLink(page, /Change.*Email address/i);
    await expect(page).toHaveURL(/\/your-details\?.*returnUrl=/);
    await page.getByLabel("Email address").fill("new.address@example.com");
    await clickContinue(page);

    await expect(page).toHaveURL(/\/summary$/);
    await expect(page.getByText("new.address@example.com")).toBeVisible();
    await expect(page.getByText(applicantEmail)).toHaveCount(0);
  });

  test("back link on a change page returns to the summary", async ({
    page,
  }) => {
    await reachSummary(page);

    await clickChangeLink(page, /Change.*Email address/i);
    await expect(page).toHaveURL(/returnUrl=/);
    await clickBack(page);

    await expect(page).toHaveURL(/\/summary$/);
    await expect(page.getByText(applicantEmail)).toBeVisible();
  });

  test("changing an answer that ignores returnUrl still returns to the summary", async ({
    page,
  }) => {
    await reachSummary(page);

    await expect(page.getByText(propertyAddress.building)).toHaveCount(3);

    // Click on change link for measurement address
    await clickChangeLink(page, /Change.*Measurement address/i);
    await expect(page).toHaveURL(/returnUrl=/);

    // Fill in the new measurement address
    await lookupAndConfirmAddress(page, {
      ...propertyAddress,
      building: "THE DEPARTMENT FOR BUSINESS & TRADE",
    });

    await expect(page).toHaveURL(/\/summary$/);
    await expect(
      page.getByText("THE DEPARTMENT FOR BUSINESS & TRADE")
    ).toBeVisible();
    await expect(page.getByText(propertyAddress.building)).toHaveCount(2);
  });
});
