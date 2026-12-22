import { Then } from "@badeball/cypress-cucumber-preprocessor";

Then("I see the upload error {string}", (error) => {
  cy.get(".govuk-error-summary").should("contain.text", error);
  cy.get(".govuk-error-message").should("contain.text", error);
});
