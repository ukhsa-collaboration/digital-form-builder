import { FormModel } from "server/plugins/engine/models";
import { PageControllerBase } from "server/plugins/engine/pageControllers/PageControllerBase";
import { SelectAnAddressPageController } from "server/plugins/engine/pageControllers/SelectAnAddressPageController";

const basePath = "addr-form";

const confirmPage = {
  title: "Confirm",
  path: "/confirm",
  controller: "SelectAnAddressPageController",
  options: { changePath: "/postcode" },
  components: [
    {
      name: "addressType",
      type: "HiddenField",
      options: { exposeToContext: true, value: "propertyAddress" },
    },
    {
      name: "propertyAddress_isCorrectAddress",
      type: "YesNoField",
      title: "Is this the correct address?",
      options: {},
    },
  ],
  next: [{ path: "/summary" }],
};

const formDef = (options: Record<string, unknown> = confirmPage.options) => ({
  startPage: "/postcode",
  pages: [
    {
      title: "Postcode",
      path: "/postcode",
      components: [],
      next: [{ path: "/confirm" }],
    },
    { ...confirmPage, options },
    { title: "Summary", path: "/summary", controller: "./pages/summary.js" },
  ],
  sections: [],
  lists: [],
  conditions: [],
  fees: [],
  outputs: [],
});

const setup = (
  state: Record<string, any>,
  options?: Record<string, unknown>
) => {
  const request: any = {
    query: { returnUrl: "/addr-form/summary" },
    pre: {},
    url: { search: "?returnUrl=%2Faddr-form%2Fsummary" },
    path: `/${basePath}/confirm`,
    services: () => ({
      cacheService: {
        getState: async () => state,
        mergeState: async () => state,
      },
    }),
  };
  const h: any = {
    redirect: jest.fn((url) => ({ redirectedTo: url })),
    view: jest.fn(() => ({ rendered: true })),
  };
  const controller = new FormModel(formDef(options) as any, {
    basePath,
  }).pages.find((p) => p.path === "/confirm") as SelectAnAddressPageController;

  return { controller, request, h };
};

describe("SelectAnAddressPageController confirm page GET", () => {
  // Rendering a page is covered elsewhere; here only the guard matters.
  beforeEach(() => {
    jest
      .spyOn(PageControllerBase.prototype, "makeGetRouteHandler")
      .mockReturnValue(async () => ({ rendered: true } as any));
  });

  afterEach(() => jest.restoreAllMocks());

  test("redirects to the lookup start, keeping returnUrl, when there is no matched address", async () => {
    const { controller, request, h } = setup({ progress: [] });

    const response: any = await controller.makeGetRouteHandler()(request, h);

    expect(response.redirectedTo).toContain(`/${basePath}/postcode`);
    expect(response.redirectedTo).toContain("returnUrl=");
  });

  test("renders when there is a matched address", async () => {
    const { controller, request, h } = setup({
      progress: [],
      propertyAddress_matchedAddress: { address: "1 High St", udprn: "1" },
    });

    expect(await controller.makeGetRouteHandler()(request, h)).toEqual({
      rendered: true,
    });
  });

  test("renders when no changePath is configured", async () => {
    const { controller, request, h } = setup({ progress: [] }, {});

    expect(await controller.makeGetRouteHandler()(request, h)).toEqual({
      rendered: true,
    });
  });
});
