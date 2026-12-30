# Working on FeatherBase

FeatherBase is an Indian bird field guide. The Vue app is in `web/`; the Express API and MongoDB persistence are in `src/`.

## Find the right code

- Start with the [feature map](docs/FEATURES.md). Find the row for the user journey, then open the named entry point and its tests. Use `rg -n '<route, symbol, or UI label>' src web/src docs` to trace a change.
- Use the [API contract](docs/API.md) for routes and response behavior, [DESIGN.md](DESIGN.md) for UI conventions, and the [data playbook](docs/AI_WORKFLOWS.md) for bird facts and imports. [ROADMAP.md](ROADMAP.md) describes future product work.
- Scoped notes cover the [API](src/AGENTS.md) and [Vue app](web/AGENTS.md). See the [README](README.md) for setup, verification commands, and deployment. Use source and executable tests to confirm behavior.

## Make a change

1. Check `git status --short` and read the relevant source and tests. Keep existing work in place.
2. Follow the existing path before adding a new one. API changes go through routes, validation where needed, controllers, services, and models. Update the consumer types, fixtures, and contract together when the response changes.
3. Reuse existing components, styles, and logic. Add a helper when it clarifies a real workflow or removes meaningful duplication. Remove dead code created by the change and keep unrelated cleanup separate. Use the Fallow report to investigate new duplication or complexity before adding suppressions.
4. Cover observable behavior and relevant failure cases with small deterministic tests. Keep tests independent of MongoDB, external services, and credentials. Use fixed clocks for date rules and fixture data for records.
5. Use `pnpm check` from the root before handing off. Report checks run, failures and known gaps. Update the feature map only when ownership, entry points, or verification move.

## Operational boundaries

- Use `.env.template` to document configuration. Keep credentials and live data out of prompts, output, fixtures, and commits.
- Use fixtures for normal coding and verification. Only connect to a live database or run write operations such as `verify-birds`, imports, and migrations when explicitly requested. Keep taxonomy, conservation status, and other disputed claims tied to source evidence.
- Let the Vite plugins regenerate `web/auto-imports.d.ts`, `web/components.d.ts`, and `web/typed-router.d.ts`.
- Get explicit approval before pushing.
