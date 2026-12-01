import * as Code from "@hapi/code";
import * as Lab from "@hapi/lab";
import Joi from "joi";
import { ContactDetailsCollectionComponent } from "@xgovformbuilder/model";
import { ContactDetailsCollection } from "server/plugins/engine/components/ContactDetailsCollection";
import contactForm from "src/server/forms/close-contact-form-nl1-test.json";

const lab = Lab.script();
exports.lab = lab;
const { expect } = Code;
const { suite, test } = lab;

suite("ContactDetailsCollection validation", () => {
  const definition: ContactDetailsCollectionComponent = {
    type: "ContactDetailsCollection",
    name: "contact_details",
    title: "Contact details",
    hint: "",
    options: {},
    schema: {},
  };
  const model: any = {};
  const payload = {
    contact_details: "",
    mobile_number: "",
    landline_number: "",
    email_address: "",
  };
  const mobile = "07400123456";
  const landline = "02071234567";
  const email = "name@example.com";

  function validate(
    options: ContactDetailsCollectionComponent["options"],
    values: Partial<typeof payload> = {}
  ) {
    const component = new ContactDetailsCollection(
      { ...definition, options },
      model
    );
    return Joi.object(component.getFormSchemaKeys()).validate(
      { ...payload, ...values },
      { abortEarly: false }
    );
  }

  test("preserves the default mobile-or-email rule", () => {
    expect(validate({}, {}).error).to.exist();
    expect(validate({}, { landline_number: landline }).error).to.exist();
    expect(validate({}, { mobile_number: mobile }).error).to.not.exist();
    expect(validate({}, { email_address: email }).error).to.not.exist();
    expect(validate({}, {}).error?.details[0].message).to.equal(
      "Enter a mobile number or email address so we can contact you"
    );
  });

  test("accepts any specified field and rejects an empty or whitespace-only submission", () => {
    const options: ContactDetailsCollectionComponent["options"] = {
      requireAnyOf: ["mobile_number", "landline_number", "email_address"],
    };
    expect(validate(options).error).to.exist();
    expect(
      validate(options, { landline_number: "   " }).error?.details.some(
        (detail) => detail.path[0] === "contact_details"
      )
    ).to.be.true();
    expect(validate(options, { mobile_number: mobile }).error).to.not.exist();
    expect(
      validate(options, { landline_number: landline }).error
    ).to.not.exist();
    expect(validate(options, { email_address: email }).error).to.not.exist();
    expect(validate(options).error?.details[0].message).to.equal(
      "Enter at least one of a mobile number, a landline number or an email address so we can contact you"
    );
  });

  test("requires all configured fields without applying the default rule", () => {
    const options: ContactDetailsCollectionComponent["options"] = {
      requireAllOf: ["landline_number", "email_address"],
    };
    expect(validate(options, { landline_number: landline }).error).to.exist();
    expect(
      validate(options, { landline_number: landline, email_address: email })
        .error
    ).to.not.exist();
    expect(validate(options).error?.details[0].message).to.equal(
      "Enter a landline number and an email address so we can contact you"
    );
  });

  test("requires both rules when any-of and all-of are configured", () => {
    const options: ContactDetailsCollectionComponent["options"] = {
      requireAllOf: ["email_address"],
      requireAnyOf: ["mobile_number", "landline_number"],
      customValidationMessages: { "any.required": "Provide email and phone" },
    };
    expect(validate(options, { email_address: email }).error).to.exist();
    expect(validate(options, { mobile_number: mobile }).error).to.exist();
    expect(
      validate(options, { email_address: email, landline_number: landline })
        .error
    ).to.not.exist();
    expect(validate(options).error?.details[0].message).to.equal(
      "Provide email and phone"
    );
  });

  test("validates entered fields even when the collection is optional", () => {
    const options: ContactDetailsCollectionComponent["options"] = {
      required: false,
      requireAnyOf: ["landline_number"],
    };
    expect(validate(options).error).to.not.exist();
    expect(
      validate(options, { email_address: "not-an-email" }).error
    ).to.exist();
  });

  test("allows a landline for both configured contact collections in the form", () => {
    const components = contactForm.pages
      .flatMap((page) => page.components)
      .filter((component) => component.type === "ContactDetailsCollection");
    expect(components.length).to.equal(2);
    components.forEach((definition) => {
      const component = new ContactDetailsCollection(
        definition as ContactDetailsCollectionComponent,
        model
      );
      const result = Joi.object(component.getFormSchemaKeys()).validate({
        contact_details_collection: "",
        mobile_number: "",
        landline_number: landline,
        email_address: "",
      });
      expect(result.error).to.not.exist();
      expect(component.getStateValueFromValidForm(result.value)).to.equal({
        mobile_number: null,
        landline_number: result.value.landline_number,
        email_address: null,
      });
    });
  });

  test("rejects invalid, empty, duplicate, or overlapping rule lists", () => {
    const invalidOptions = [
      { requireAnyOf: ["unknown"] },
      { requireAnyOf: [] },
      { requireAllOf: "email_address" },
      { requireAnyOf: ["mobile_number", "mobile_number"] },
      {
        requireAnyOf: ["email_address", "mobile_number"],
        requireAllOf: ["email_address"],
      },
    ];
    invalidOptions.forEach((options) => {
      expect(
        () =>
          new ContactDetailsCollection(
            { ...definition, options: options as any },
            model
          )
      ).to.throw(Error, /Invalid contact details rules/);
    });
  });
});
