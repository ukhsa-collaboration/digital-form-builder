import { expect, type Page } from "@playwright/test";

export type Person = {
  title: string;
  firstName: string;
  lastName: string;
};

export async function clickContinue(
  page: Page,
  buttonName: string = "Continue"
) {
  await page.getByRole("button", { name: buttonName, exact: true }).click();
}

export async function answerYesNo(
  page: Page,
  question: string | RegExp,
  answer: "Yes" | "No"
) {
  // Question should be the fieldset legend (group name)
  const group = page.getByRole("group", { name: question }).first();
  await expect(group).toBeVisible();
  await group.getByRole("radio", { name: answer, exact: true }).check();
}

export async function answerYesNoAndContinue(
  page: Page,
  question: string | RegExp,
  answer: "Yes" | "No"
) {
  await answerYesNo(page, question, answer);
  await clickContinue(page);
}

/**
 * Fills the postcode + building lookup page, picks the first address returned
 * by the mock address API, and confirms it.
 */
export async function lookupAndConfirmAddress(
  page: Page,
  { postcode, building }: { postcode: string; building: string }
) {
  await page.getByLabel("Postcode", { exact: true }).fill(postcode);
  await page.getByLabel("Building number or name").fill(building);
  await clickContinue(page, "Find address");

  // Fails fast with a readable error if the lookup page isn't reached
  await expect(page.locator(".govuk-error-summary")).toHaveCount(0);
  await expect(page).toHaveURL(/address-confirm/); // adjust to the real results path

  await expect(
    page.getByRole("group", { name: "Is this the correct address?" }).first()
  ).toBeVisible();

  await answerYesNoAndContinue(page, "Is this the correct address?", "Yes");
}

export async function fillRecipientName(
  page: Page,
  { title, firstName, lastName }: Person
) {
  await page.getByRole("radio", { name: title, exact: true }).check();
  await page.getByLabel("First name", { exact: true }).fill(firstName);
  await page.getByLabel("Last name", { exact: true }).fill(lastName);
}

export async function acceptTermsOnSummary(page: Page) {
  await expect(page).toHaveURL(/\/summary$/);
  await page.getByRole("checkbox").check();
}

export async function clickBack(page: Page) {
  await page.locator(".govuk-back-link").click();
}

export async function clickChangeLink(page: Page, label: string | RegExp) {
  await page.getByRole("link", { name: label }).first().click();
}
