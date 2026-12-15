import * as Code from "@hapi/code";
import * as Lab from "@hapi/lab";
import * as cheerio from "cheerio";
import nunjucks from "nunjucks";
import path from "path";

import { ComponentCollection } from "server/plugins/engine/components/ComponentCollection";
import { FormModel } from "server/plugins/engine/models/FormModel";

const lab = Lab.script();
exports.lab = lab;
const { expect } = Code;
const { suite, test } = lab;

suite("ContactDetailsCollection", () => {
  const buildCollection = (required = true) =>
    new ComponentCollection(
      [
        {
          type: "ContactDetailsCollection",
          name: "contact_details",
          title: "Contact details",
          options: { required },
        },
      ],
      new FormModel(
        {
          pages: [],
          startPage: "/start",
          sections: [],
          lists: [],
          conditions: [],
        },
        {}
      )
    );

  const emptyPayload = {
    contact_details: "",
    mobile_number: "",
    landline_number: "",
    email_address: "",
  };
  const requiredMessage =
    "Enter a mobile number or email address so we can contact you";
  const emailMessage = "Enter an email address in the correct format";

  for (const scenario of [
    {
      title: "requires mobile or email when all inputs are empty",
      payload: emptyPayload,
      required: true,
      name: "contact_details",
      message: requiredMessage,
    },
    {
      title: "requires mobile or email even when a valid landline is supplied",
      payload: { ...emptyPayload, landline_number: "020 7123 4567" },
      required: true,
      name: "contact_details",
      message: requiredMessage,
    },
    {
      title: "reports invalid email on the email field, not the collection",
      payload: { ...emptyPayload, email_address: "not-an-email" },
      required: true,
      name: "email_address",
      message: emailMessage,
    },
    {
      title: "still validates supplied email when the collection is optional",
      payload: { ...emptyPayload, email_address: "not-an-email" },
      required: false,
      name: "email_address",
      message: emailMessage,
    },
  ]) {
    test(scenario.title, () => {
      const collection = buildCollection(scenario.required);
      const result = collection.formSchema.validate(scenario.payload, {
        abortEarly: false,
      });

      expect(
        result.error?.details.map(({ path, message }) => ({ path, message }))
      ).to.equal([{ path: [scenario.name], message: scenario.message }]);
    });
  }

  for (const scenario of [
    {
      title: "accepts a valid mobile number without email",
      payload: { ...emptyPayload, mobile_number: "07400 123456" },
      required: true,
    },
    {
      title: "accepts a valid email without mobile",
      payload: { ...emptyPayload, email_address: "name@example.com" },
      required: true,
    },
    {
      title: "accepts both valid mobile and email",
      payload: {
        ...emptyPayload,
        mobile_number: "07400 123456",
        email_address: "name@example.com",
      },
      required: true,
    },
    {
      title: "accepts empty inputs when the collection is optional",
      payload: emptyPayload,
      required: false,
    },
  ]) {
    test(scenario.title, () => {
      const collection = buildCollection(scenario.required);
      const result = collection.formSchema.validate(scenario.payload, {
        abortEarly: false,
      });

      expect(result.error).to.be.undefined();
    });
  }

  suite("error display", () => {
    const errors = {
      titleText: "There is a problem",
      errorList: [
        {
          path: "contact_details",
          href: "#contact_details",
          name: "contact_details",
          text: requiredMessage,
        },
      ],
    };

    test("view model exposes the error message and validation hidden field", () => {
      const [viewModel] = buildCollection().getViewModel({}, errors);

      expect(viewModel.model.errorMessage?.text).to.equal(requiredMessage);
      expect(viewModel.model.hiddenFields?.[0].model.id).to.equal(
        "contact_details-validation"
      );
      expect(viewModel.model.hiddenFields?.[0].model.name).to.equal(
        "contact_details"
      );
    });

    test("template renders a focusable group so the error summary link works", () => {
      const [viewModel] = buildCollection().getViewModel({}, errors);
      const views = path.resolve(
        __dirname,
        "../../../../../../src/server/plugins/engine/views"
      );
      const govuk = path.dirname(require.resolve("govuk-frontend"));
      const environment = new nunjucks.Environment(
        new nunjucks.FileSystemLoader([
          views,
          govuk,
          path.join(govuk, "components"),
        ])
      );
      const html = environment.renderString(
        '{% from "components/contactdetailscollection.html" import ContactDetailsCollection %}{{ ContactDetailsCollection(component) }}',
        { component: viewModel }
      );
      const $ = cheerio.load(html);

      expect($("#contact_details").length).to.equal(1);
      expect($("#contact_details").attr("tabindex")).to.equal("-1");
      expect($("#contact_details #contact_details-error").length).to.equal(1);
      expect(
        $('input[type="hidden"][name="contact_details"]').attr("id")
      ).to.equal("contact_details-validation");
    });
  });
});
