import { PageControllerBase } from "./PageControllerBase";
import { getReturnUrl, normalizeUrlPath, redirectTo } from "../helpers";
import { ControllerError } from "server/plugins/engine/errors";
import type { HapiRequest, HapiResponseToolkit } from "server/types";
import type { PrefillEvent, PrefillPatch } from "server/services/hooks/types";
import type { HookState } from "server/services/hooks/types";

export const PREFILL_HOOK_NAME = "PrefillPageController.onPost";
export const COMPLETED_PREFILL_PAGES_KEY = "completedPrefillPages";

type CompletedPrefillPages = Readonly<
  Record<string, { readonly previousUrl: string | null }>
>;

const stripQuery = (url: string) => normalizeUrlPath(url).split("?")[0];

/**
 * Where to send a user who requests a prefill page they have already completed.
 *
 * - On the page before it (re-submitting after going back): carry on forwards.
 * - Anywhere else (browser or in-app back from a later page): go back to the
 *   page before it, so the user is never stuck in a redirect loop.
 */
export const resolveCompletedRedirect = (
  progress: ReadonlyArray<string>,
  previousUrl: string | null,
  nextUrl: string
): string => {
  if (!previousUrl) return nextUrl;

  const lastVisited = progress[progress.length - 1];
  const isOnPreviousPage =
    lastVisited !== undefined &&
    stripQuery(lastVisited) === stripQuery(previousUrl);

  return isOnPreviousPage ? nextUrl : previousUrl;
};

/**
 * A page that is shown once and, when submitted, sets other state in the
 * journey (e.g. "is the delivery address the same?" copying one address to
 * another). What it sets is decided by the form's `PrefillPageController.onPost`
 * hook, which acts as a reducer: `(state, event) => patch`.
 *
 * Once submitted it is never shown again: it is removed from `progress` (so
 * back links skip it) and its GET and POST redirect away.
 */
export class PrefillPageController extends PageControllerBase {
  makeGetRouteHandler() {
    const render = super.makeGetRouteHandler();

    return async (request: HapiRequest, h: HapiResponseToolkit) =>
      (await this.skipForChangeLink(request, h)) ??
      (await this.redirectIfCompleted(request, h)) ??
      render(request, h);
  }

  makePostRouteHandler() {
    return async (request: HapiRequest, h: HapiResponseToolkit) => {
      const changeLinkRedirect = await this.skipForChangeLink(request, h);
      if (changeLinkRedirect) return changeLinkRedirect;

      const completedRedirect = await this.redirectIfCompleted(request, h);
      if (completedRedirect) return completedRedirect;

      if (!this.model.def.hooks?.[PREFILL_HOOK_NAME]) {
        throw new ControllerError(
          `No '${PREFILL_HOOK_NAME}' hook configured for prefill page '${this.path}'`,
          { code: 500 }
        );
      }

      const response = await this.handlePostRequest(request, h);
      if (response?.source?.context?.errors) {
        return response;
      }

      const patch = await request.hook.run<
        PrefillPatch,
        HookState,
        PrefillEvent
      >(PREFILL_HOOK_NAME, {
        model: this.model,
        event: { type: "submitted", pagePath: this.path },
      });

      const { cacheService } = request.services([]);
      const state = await cacheService.getState(request);
      const progress: string[] = state.progress ?? [];

      const ownIndex = progress
        .map(stripQuery)
        .lastIndexOf(normalizeUrlPath(`/${this.model.basePath}${this.path}`));
      const previousUrl = ownIndex > 0 ? progress[ownIndex - 1] : null;

      const savedState = await cacheService.mergeState(request, {
        ...patch,
        [COMPLETED_PREFILL_PAGES_KEY]: {
          ...this.completedPages(state),
          [this.path]: { previousUrl },
        },
        progress: progress.filter((_, index) => index !== ownIndex),
      });

      return this.proceed(
        request,
        h,
        this.getConditionEvaluationContext(this.model, savedState),
        false
      );
    };
  }

  private completedPages(state: HookState): CompletedPrefillPages {
    return state[COMPLETED_PREFILL_PAGES_KEY] ?? {};
  }

  /**
   * Prefill pages belong to the main journey only. A request carrying
   * `returnUrl` comes from a summary page "Change" link, so move straight on
   * to the next page (keeping `returnUrl`) without showing or running it.
   */
  private async skipForChangeLink(
    request: HapiRequest,
    h: HapiResponseToolkit
  ) {
    if (!getReturnUrl(request)) return undefined;

    const { cacheService } = request.services([]);
    const state = await cacheService.getState(request);
    const nextUrl = this.getNext(
      this.getConditionEvaluationContext(this.model, state)
    );

    return redirectTo(request, h, nextUrl);
  }

  private async redirectIfCompleted(
    request: HapiRequest,
    h: HapiResponseToolkit
  ) {
    const { cacheService } = request.services([]);
    const state = await cacheService.getState(request);
    const completed = this.completedPages(state)[this.path];

    if (!completed) return undefined;

    const nextUrl = this.getNext(
      this.getConditionEvaluationContext(this.model, state)
    );

    return h.redirect(
      resolveCompletedRedirect(
        state.progress ?? [],
        completed.previousUrl,
        nextUrl
      )
    );
  }
}
