# Project instructions and scope

Bookstore is a Vue 3 + Vuetify 4 + TypeScript application and architecture reference with authentication, CRUD pages, orders, persisted cart and automated tests. It is not a domain-neutral starter.

Ruler combines these tracked instruction sources into generated agent files:

- `.ruler/AGENTS.md`: repository entry point and commands.
- `.ruler/vue-general.md`: portable Vue engineering guidance; adapt it when starting another project.
- `.ruler/vue-sfc-style.md`: team style pattern for every `.vue` file (attribute/class order, `<script setup>` layout, BEM, template rules).
- `.ruler/bookstore.md`: this repository's detailed architecture and explicit local decisions.

Read all four. Bookstore-specific decisions take precedence over portable defaults in this repository. Edit these source files, then run `npm run mcp`; never hand-edit generated `CLAUDE.md`, root `AGENTS.md` or other generated agent outputs. Ruler configuration is `.ruler/ruler.toml`.

For onboarding and reuse, read `README.md` and `docs/REFERENCE.md`. Known limitations and what is unverified are listed in `docs/REFERENCE.md`.

## Commands and environment

Use npm and `package-lock.json`. The lockfile is the dependency baseline; the current snapshot uses Vue Router 5. Routes are registered manually using `src/router/routes.ts`.

```bash
npm ci
npm run mcp             # generate local agent instructions/MCP configuration
npm run generate:types  # live local backend OpenAPI -> src/api/generated/schema.d.ts (committed; commit the diff)
npm run build-dev-only  # generate declarations and compile the dev-mode bundle
npm run serve:dev       # Vite mode dev, port 5173
npm run serve:uat
npm run serve:prod
npm run build:dev
npm run build:uat
npm run build:prod
npm run preview:dev
npm run preview:uat
npm run preview:prod
npm run lint
npm run type-check
npm test
npm run test:watch
```

Vite modes are `dev|uat|prod`, loading `.env.dev|.env.uat|.env.prod`. `VITE_API_DOMAIN` has no trailing slash and `VITE_API_PREFIX` has no leading slash. Public `VITE_*` variables must not contain secrets. All three tracked files currently point to localhost; set deployment-specific values before deployment.

`generate:types` currently reads `http://localhost:3000/api/openapi/json` directly; changing Vite mode or env variables does not change that script's URL. It requires a running compatible backend. `schema.d.ts` is committed; a fresh clone only needs the generated auto-import/component declarations (run `npm run build-dev-only` once) before standalone type-check. CI (`.github/workflows/ci.yml`) runs build-dev-only, lint, type-check and tests. Never hand-edit generated declarations.

## Tests

Specs live next to source in `__tests__/`; shared helpers are in `src/test/`. Mock the `api/modules/*` boundary and use real stores, composables and router. API/client tests can use a fake axios adapter to test the real HTTP client without network calls. `src/test/setup.ts` rejects unexpected network requests by default.

Run Vitest from an uppercase drive path on Windows (`D:/...` here); a lowercase `d:` cwd can cause duplicate module loading and `Cannot read properties of undefined (reading 'config')`.
The test config does not generate auto-import declarations; use the Vite build/dev step for them. `npm run type-check` checks the application (`tsconfig.app.json`) and then the specs too (`type-check:specs`, `tsconfig.vitest.json`); both must pass. Browser E2E and live-backend verification are not part of the validated baseline.
