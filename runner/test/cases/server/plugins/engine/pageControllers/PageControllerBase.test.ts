import * as Code from "@hapi/code";
import * as Lab from "@hapi/lab";
import * as cheerio from "cheerio";
import nunjucks from "nunjucks";
import path from "path";

import { PageControllerBase } from "server/plugins/engine/pageControllers";
import { FormModel } from "src/server/plugins/engine/models/FormModel";

const lab = Lab.script();
exports.lab = lab;
const { expect } = Code;
const { suite, test } = lab;

suite("PageControllerBase", () => {
  test("getErrors correctly parses ISO string to readable string", () => {
    const def = {
      title: "When will you get married?",
      path: "/first-page",
      name: "",
      components: [
        {
          name: "approximate",
          options: {
            required: true,
            maxDaysInFuture: 30,
          },
          type: "DateField",
          title: "Approximate date of marriage",
          schema: {},
        },
      ],
      next: [
        {
          path: "/second-page",
        },
      ],
    };
    const page = new PageControllerBase(
      new FormModel(
        {
          pages: [],
          startPage: "/start",
          sections: [],
          lists: [],
          conditions: [],
        },
        {}
      ),
      def
    );
    const error = {
      error: {
        details: [
          {
            message:
              '"Approximate date of marriage" must be on or before 2021-12-25T00:00:00.000Z',
            path: ["approximate"],
          },
          {
            message: "something invalid",
            path: ["somethingElse"],
          },
        ],
      },
    };

    expect(page.getErrors(error)).to.equal({
      titleText: "There is a problem",
      errorList: [
        {
          path: "approximate",
          href: "#approximate",
          name: "approximate",
          text: `"Approximate date of marriage" must be on or before 25 December 2021`,
        },
        {
          path: "somethingElse",
          href: "#somethingElse",
          name: "somethingElse",
          text: "something invalid",
        },
      ],
    });
  });

  test("links contact details group errors to the visible error message", () => {
    const page = new PageControllerBase(
      new FormModel(
        {
          pages: [],
          startPage: "/start",
          sections: [],
          lists: [],
          conditions: [],
        },
        {}
      ),
      {
        path: "/contact",
        components: [
          {
            type: "ContactDetailsCollection",
            name: "contact_details",
            title: "Contact details",
            options: { required: true },
          },
        ],
      }
    );
    const result = page.validateForm({
      contact_details: "",
      mobile_number: "",
      landline_number: "",
      email_address: "",
    });

    expect(result.errors?.errorList).to.equal([
      {
        path: "contact_details",
        href: "#contact_details",
        name: "contact_details",
        text: "Enter a mobile number or email address so we can contact you",
      },
    ]);

    const viewModel = page.components.getViewModel({}, result.errors);
    expect(viewModel[0].model.errorMessage?.text).to.equal(
      "Enter a mobile number or email address so we can contact you"
    );
    expect(viewModel[0].model.hiddenFields?.[0].model.id).to.equal(
      "contact_details-validation"
    );
    expect(viewModel[0].model.hiddenFields?.[0].model.name).to.equal(
      "contact_details"
    );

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
      { component: viewModel[0] }
    );
    const $ = cheerio.load(html);
    expect($("#contact_details").length).to.equal(1);
    expect($("#contact_details").attr("tabindex")).to.equal("-1");
    expect($("#contact_details #contact_details-error").length).to.equal(1);
    expect(
      $('input[type="hidden"][name="contact_details"]').attr("id")
    ).to.equal("contact_details-validation");
  });

  suite("proceed", () => {
    const mockH = { redirect: (path: string) => path };
    const requestWithReturnUrl = {
      query: { returnUrl: "/return-here" },
    } as any;

    const buildPage = (honorReturnURL: any) => {
      const model = new FormModel(
        {
          pages: [
            { path: "/second-page", title: "Second page", components: [] },
          ],
          startPage: "/start",
          sections: [],
          lists: [],
          conditions: [],
        },
        { basePath: "test-form" }
      );
      model.conditions = {
        matchingCondition: { fn: (state: any) => state.foo === true },
      } as any;

      return new PageControllerBase(model, {
        path: "/first-page",
        title: "First page",
        name: "",
        components: [],
        next: [{ path: "/second-page" }],
        options: { honorReturnURL },
      });
    };

    test("honours a plain boolean honorReturnURL as before", () => {
      const page = buildPage(false);
      const result = page.proceed(requestWithReturnUrl, mockH as any, {});
      expect(result).to.startWith("/test-form/second-page");
    });

    test("resolves a conditional array to false when a condition matches", () => {
      const page = buildPage([
        { condition: "matchingCondition", value: false },
        { value: true },
      ]);
      const result = page.proceed(requestWithReturnUrl, mockH as any, {
        foo: true,
      });
      expect(result).to.startWith("/test-form/second-page");
    });

    test("falls back to true when no conditional case matches", () => {
      const page = buildPage([
        { condition: "matchingCondition", value: false },
      ]);
      const result = page.proceed(requestWithReturnUrl, mockH as any, {
        foo: false,
      });
      expect(result).to.equal("/return-here");
    });
  });
});
