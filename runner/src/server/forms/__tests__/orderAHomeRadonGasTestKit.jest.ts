import fs from "fs";
import path from "path";
import { FormModel } from "server/plugins/engine/models";
import { PrefillPageController } from "server/plugins/engine/pageControllers/PrefillPageController";
import { hookRegistry } from "server/services/hooks/registry";

describe("order-a-home-radon-gas-test-kit form", () => {
  const def = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../order-a-home-radon-gas-test-kit.json"),
      "utf8"
    )
  );
  const model = new FormModel(def, { basePath: "gtk" });

  test("the once-only pages are prefill pages backed by a registered hook", () => {
    for (const path of ["/kit-details", "/kit-address-results-confirm"]) {
      expect(model.pages.find((p) => p.path === path)).toBeInstanceOf(
        PrefillPageController
      );
    }
    expect(Object.keys(hookRegistry)).toContain(
      def.hooks["PrefillPageController.onPost"]
    );
  });

  test("no summary change link sends the user back to a once-only page", () => {
    const summary = JSON.stringify(
      def.pages.find((p) => p.path === "/summary")
    );

    expect(summary).not.toContain('"/kit-details"');
    expect(summary).not.toContain('"/kit-address-results-confirm"');
  });
});
