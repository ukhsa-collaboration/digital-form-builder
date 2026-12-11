import { HapiRequest, HapiServer } from "server/types";
import { ControllerError } from "server/plugins/engine/errors";
import { hookRegistry, isHookAction } from "./registry";
import { Hook, HookModel, HookState } from "./types";

/**
 * Looks up and runs the hook configured in the form's top-level `hooks` block
 * under `hookName`, if any. Returns `undefined` when no hook is configured or
 * the value is `"void"`.
 *
 * Called through the decorated `request.hook.run`, e.g.
 *   request.hook.run("HeadlessSummaryPageController.onSubmit", { model, state })
 */
export async function runHook(
  hookName: string,
  request: HapiRequest,
  context: {
    model: HookModel;
    state?: HookState;
    event?: unknown;
  }
) {
  const actionName = context.model.def.hooks?.[hookName];

  if (!actionName || actionName === "void") {
    request.logger.trace([
      "runHook",
      `No hook configured for '${hookName}', skipping`,
    ]);

    return;
  }

  request.logger.trace([
    "runHook",
    `Running hook '${actionName}' for '${hookName}'`,
  ]);

  if (!isHookAction(actionName)) {
    request.logger.trace([
      "runHook",
      `Unknown hook action '${actionName}' for '${hookName}'`,
    ]);

    throw new ControllerError(`Unknown hook action '${actionName}'`, {
      code: 500,
    });
  }

  // The action is chosen by name from form config, so each hook's specific
  // event type can't be checked here; hooks only read the event they declare.
  const hook = hookRegistry[actionName] as Hook<unknown, HookState, unknown>;

  const { cacheService } = request.service.getServices("cacheService");

  const state: HookState =
    context.state ?? (await cacheService.getState(request));

  const result = await hook(request, {
    state,
    model: context.model,
    ...(context.event !== undefined ? { event: context.event } : {}),
  });

  request.logger.trace([
    "runHook",
    `Hook '${actionName}' for '${hookName}' completed`,
  ]);

  return result;
}

export default {
  plugin: {
    name: "hooks",
    register: (server: HapiServer) => {
      server.decorate(
        "request",
        "hook",
        (request: HapiRequest) => ({
          run: (
            hookName: string,
            context: { model: HookModel; state?: HookState; event?: unknown }
          ) => runHook(hookName, request, context),
        }),
        { apply: true }
      );
    },
  },
};
