# Portable Vue engineering guidance

These are reusable defaults for Vue projects. Adapt them to the target repository's dependencies, tooling and contract. Explicit project decisions take precedence. Bookstore-specific rules are in `.ruler/bookstore.md` and must not become requirements in unrelated applications.

## Boundaries

- Use Vue Composition API, `<script lang="ts" setup>` and typed component props/events. Use PascalCase for SFCs, `useXxx.ts` for composables and descriptive camelCase for functions/state.
- Keep pages responsible for route-level coordination. Put reusable UI in components, reactive behavior in composables, shared application state in stores, stateless helpers in utils, transport in API modules and plugin installation in plugins.
- Prefer props down and events up. Use a store when unrelated consumers need the same state; each ordinary composable invocation should own its own state.
- Keep business decisions and event emission in named script handlers. Templates describe UI. Prefer component props or scoped classes over inline styles, except for genuinely dynamic values.
- Keep translations in locale resources. Keep shared design tokens, Sass configuration and emitted global CSS in distinct roles.

## Reactivity and asynchronous work

- Use `computed` for derived state and watchers for effects. Avoid duplicating derived state.
- Use `ref` when nested mutations must update UI. Use `shallowRef` when replacing a fetched object/array as a whole; replace `.value` rather than mutating its raw nested data.
- Accept reactive refs/getters when an input can change. Read adaptable inputs with `toValue` inside the tracked effect. Do not turn route params into a one-time string snapshot.
- Cancel obsolete requests and dispose watchers/timers with the owning scope. Guard results against stale requests even when cancellation is supported.
- Reset loading/error/entity state explicitly when an input becomes absent. Aborted work must not leave loading stuck or restore obsolete data.
- Capture the target identity before an async confirmation or mutation. Before applying results, check that route, component lifetime and session are still relevant.
- Snapshot mutable payload values before awaiting. Reconcile responses with concurrent edits rather than clearing new state. Session-owned work must not overwrite another session's identity, token or state.

## Routing and API

- Follow the target project's router registration mechanism. Verify dependency versions before assuming router features or generated route types are available.
- Await async navigation where the next action depends on its completion. Validate redirect destinations; backend authorization remains authoritative.
- Store shareable list filters/page in the URL when appropriate. Define parsing/defaults and preserve deliberate debounce/page-reset behavior.
- Centralize HTTP transport and cross-cutting error/session behavior. Derive request/response types from the actual backend contract when available.
- Add a mapper only for a real shape or semantic transform. Do not add casing conversion, envelope handling, token refresh or multiple clients unless the target backend requires them.
- Keep API functions cancelable where useful; expose reactive loading/error/data through composables rather than importing Vue reactivity into transport modules.

## Tests and validation

- Test visible behavior, emitted public events and observable store/composable results. Mock the external boundary specified by the target project, keeping internal integration real.
- Use deferred promises to test response ordering, navigation during requests, session changes, cancellation and concurrent edits. Use fake timers for debounce and timeout behavior.
- Await DOM interactions and use `flushPromises`/appropriate waiting for asynchronous work. Dispose mounted components/scopes and restore mocks/timers.
- Use realistic typed fixtures. A passing transpiled test suite is not a substitute for a TypeScript check.
- Run the repository's lint, type-check, tests and relevant build before establishing a baseline. Distinguish unit/integration checks from browser E2E and live-backend checks.
- Do not copy generated files, environment values or personal agent permissions into another project as defaults. Regenerate artifacts from its own sources.
