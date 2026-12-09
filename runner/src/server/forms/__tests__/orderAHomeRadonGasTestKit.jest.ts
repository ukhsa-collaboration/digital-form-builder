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

  test("/kit-details is a prefill page backed by a registered hook", () => {
    const page = model.pages.find((p) => p.path === "/kit-details");

    expect(page).toBeInstanceOf(PrefillPageController);
    expect(Object.keys(hookRegistry)).toContain(
      def.hooks["PrefillPageController.onPost"]
    );
  });

  test("no summary change link sends the user back to the once-only page", () => {
    const summary = def.pages.find((p) => p.path === "/summary");

    expect(JSON.stringify(summary)).not.toContain('"/kit-details"');
  });
});
