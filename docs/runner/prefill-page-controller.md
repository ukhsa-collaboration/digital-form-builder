# PrefillPageController

A page that is shown once and, when submitted, sets other state in the journey — for example "Is the
delivery address the same as the measurement address?", which copies one address into another.
Copies are unlinked: later edits to the source do not update the target.

- Controller: [`PrefillPageController.ts`](./../../runner/src/server/plugins/engine/pageControllers/PrefillPageController.ts)
- Hook types: [`hooks/types.ts`](./../../runner/src/server/services/hooks/types.ts) (`PrefillEvent`, `PrefillPatch`, `PrefillHook`)
- Example handler: [`rpsGtkPrefillPageOnPost`](./../../runner/src/server/services/hooks/rps/rpsGtkPrefillPageOnPost.ts)

## Configuring a form

Set the page's `controller` and name a registered handler against the `PrefillPageController.onPost`
hook point (see [global hooks](./hooks.md)):

```json5
{
  hooks: {
    "PrefillPageController.onPost": "rpsGtkPrefillPageOnPost",
  },
  pages: [
    {
      path: "/kit-address-results-confirm",
      title: "Delivery Details",
      controller: "PrefillPageController",
      components: [
        /* the question(s) the user answers, e.g. a "same address?" radio */
      ],
      next: [{ path: "/next-page" }],
    },
  ],
}
```

A form with a prefill page but no `PrefillPageController.onPost` hook fails the POST with a
`ControllerError` (500).

## The hook

The handler is a reducer: `(request, { model, event, state }) => patch`.

- `event` is `{ type: "submitted", pagePath }`.
- `state` is the saved session state, including the answers just submitted. It must not be mutated.
- The returned `patch` is a `Record<string, unknown>` of state keys that is merged into the session.

## Behaviour

On GET, the page renders as a normal page. On POST:

1. If the page was already completed, redirect away (see below).
2. Validate and save the answers as `PageControllerBase` does. On validation errors, re-render.
3. Run the hook and merge the returned patch into state.
4. Record the page in `completedPrefillPages` (keyed by page path, storing the URL of the page
   before it) and remove it from `progress`, so back links skip it.
5. Proceed to the next page.

### Revisiting a completed page

A completed page is never shown again; both GET and POST redirect:

- If the user's last visited page is the one before the prefill page (they went back and are
  re-submitting), they are sent forwards to the next page.
- Otherwise (browser or in-app back from a later page) they are sent back to the page before it.

This avoids a redirect loop when stepping back through the journey. The logic is in
`resolveCompletedRedirect`.

### Change links

Prefill pages are never visited from a summary page "Change" link. A GET or POST carrying a
`returnUrl` query param is redirected straight to the next page (keeping `returnUrl`), without
rendering the page or running the hook.

## Gotchas

- Because the page is removed from `progress`, a user cannot change their answer by going back to
  it. To let them change the result, they must edit the target fields directly. This is by design.
- `completedPrefillPages` lives in session state, so it is cleared with the session.
