import { FormModel } from "server/plugins/engine/models";
import {
  PrefillPageController,
  resolveCompletedRedirect,
} from "server/plugins/engine/pageControllers/PrefillPageController";

const basePath = "prefill-form";

const formDef = (hooks: Record<string, string> = {}) => ({
  startPage: "/before",
  hooks,
  pages: [
    {
      title: "Before",
      path: "/before",
      components: [],
      next: [{ path: "/prefill" }],
    },
    {
      title: "Prefill",
      path: "/prefill",
      controller: "PrefillPageController",
      components: [
        {
          type: "YesNoField",
          name: "sameAddress",
          title: "Same address?",
          options: {},
        },
      ],
      next: [{ path: "/after" }],
    },
    {
      title: "After",
      path: "/after",
      components: [],
      next: [{ path: "/summary" }],
    },
    { title: "Summary", path: "/summary", controller: "./pages/summary.js" },
  ],
  sections: [],
  lists: [],
  conditions: [],
  fees: [],
  outputs: [],
});

const setup = ({
  hooks = { "PrefillPageController.onPost": "somePrefillAction" },
  state = {},
  payload = {},
  patch = {},
}: {
  hooks?: Record<string, string>;
  state?: Record<string, any>;
  payload?: Record<string, unknown>;
  patch?: Record<string, unknown>;
} = {}) => {
  let current: Record<string, any> = { ...state };
  const cacheService = {
    getState: jest.fn(async () => current),
    mergeState: jest.fn(async (_request, update) => {
      current = { ...current, ...update };
      return current;
    }),
  };
  const run = jest.fn(async () => patch);
  const request: any = {
    query: {},
    pre: {},
    payload,
    url: { search: "" },
    path: `/${basePath}/prefill`,
    services: () => ({ cacheService }),
    hook: { run },
  };
  const h: any = {
    redirect: jest.fn((url) => ({ redirectedTo: url })),
    view: jest.fn((_name, context) => ({ source: { context } })),
  };
  const model = new FormModel(formDef(hooks) as any, { basePath });
  const controller = model.pages.find(
    (page) => page.path === "/prefill"
  ) as PrefillPageController;

  return { controller, request, h, run, getState: () => current };
};

describe("PrefillPageController", () => {
  const before = `/${basePath}/before`;
  const prefill = `/${basePath}/prefill`;
  const after = `/${basePath}/after`;

  test("is the controller used for the page", () => {
    expect(setup().controller).toBeInstanceOf(PrefillPageController);
  });

  describe("POST", () => {
    test("runs the hook, merges its patch, and records the page as completed", async () => {
      const { controller, request, h, run, getState } = setup({
        state: { progress: [before, prefill] },
        payload: { sameAddress: "true" },
        patch: { kitAddress_selectedAddress: { address: "1 High St" } },
      });

      const response = await controller.makePostRouteHandler()(request, h);

      expect(run).toHaveBeenCalledWith("PrefillPageController.onPost", {
        model: controller.model,
        event: { type: "submitted", pagePath: "/prefill" },
      });
      expect(getState()).toMatchObject({
        sameAddress: true,
        kitAddress_selectedAddress: { address: "1 High St" },
        completedPrefillPages: { "/prefill": { previousUrl: before } },
      });
      expect(response).toEqual({ redirectedTo: after });
    });

    test("removes the page from progress so back links skip it", async () => {
      const { controller, request, h, getState } = setup({
        state: { progress: [before, prefill] },
        payload: { sameAddress: "false" },
      });

      await controller.makePostRouteHandler()(request, h);

      expect(getState().progress).toEqual([before]);
    });

    test("does not run the hook when the answers are invalid", async () => {
      const { controller, request, h, run, getState } = setup({
        state: { progress: [before, prefill] },
        payload: {},
      });

      await controller.makePostRouteHandler()(request, h);

      expect(run).not.toHaveBeenCalled();
      expect(getState().completedPrefillPages).toBeUndefined();
    });

    test("throws when no hook is configured", async () => {
      const { controller, request, h } = setup({
        hooks: {},
        payload: { sameAddress: "true" },
      });

      await expect(
        controller.makePostRouteHandler()(request, h)
      ).rejects.toThrow("No 'PrefillPageController.onPost' hook configured");
    });

    test("treats a hook configured as 'void' as an empty patch", async () => {
      const { controller, request, h, run } = setup({
        hooks: { "PrefillPageController.onPost": "void" },
        state: { progress: [before, prefill] },
        payload: { sameAddress: "true" },
      });
      run.mockResolvedValueOnce(undefined as any);

      const response = await controller.makePostRouteHandler()(request, h);

      expect(response).toEqual({ redirectedTo: after });
    });
  });

  describe("once completed", () => {
    const completed = {
      completedPrefillPages: { "/prefill": { previousUrl: before } },
    };

    test("GET from a later page (back button) goes back to the previous page", async () => {
      const { controller, request, h } = setup({
        state: { ...completed, progress: [before, after] },
      });

      const response = await controller.makeGetRouteHandler()(request, h);

      expect(response).toEqual({ redirectedTo: before });
    });

    test("GET from the previous page carries on to the next page", async () => {
      const { controller, request, h } = setup({
        state: { ...completed, progress: [before] },
      });

      const response = await controller.makeGetRouteHandler()(request, h);

      expect(response).toEqual({ redirectedTo: after });
    });

    test("POST never re-runs the hook", async () => {
      const { controller, request, h, run } = setup({
        state: { ...completed, progress: [before] },
        payload: { sameAddress: "false" },
      });

      await controller.makePostRouteHandler()(request, h);

      expect(run).not.toHaveBeenCalled();
    });
  });

  describe("change links (returnUrl set)", () => {
    test.each(["GET", "POST"])(
      "%s skips the page, keeps returnUrl and does not run the hook",
      async (method) => {
        const { controller, request, h, run, getState } = setup({
          state: { progress: [before] },
          payload: { sameAddress: "true" },
        });
        request.query = { returnUrl: `/${basePath}/summary` };

        const handler =
          method === "GET"
            ? controller.makeGetRouteHandler()
            : controller.makePostRouteHandler();
        const response = await handler(request, h);

        expect(response).toEqual({
          redirectedTo: `${after}?returnUrl=%2F${basePath}%2Fsummary`,
        });
        expect(run).not.toHaveBeenCalled();
        expect(getState().completedPrefillPages).toBeUndefined();
      }
    );
  });
});

describe("resolveCompletedRedirect", () => {
  test("goes forward when there is no previous page", () => {
    expect(resolveCompletedRedirect(["/f/after"], null, "/f/after")).toBe(
      "/f/after"
    );
  });

  test("ignores query strings when comparing the previous page", () => {
    expect(
      resolveCompletedRedirect(["/f/before?x=1"], "/f/before", "/f/after")
    ).toBe("/f/after");
  });
});
