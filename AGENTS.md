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
5. Before committing or handing off, run `pnpm check` and `pnpm quality:gate`. Review `pnpm quality:diff --base <ref>` against the ref before your changes. Resolve confirmed regressions and rerun the checks. Explain remaining advisory findings or false positives in the handoff. Keep unrelated debt out of the change and do not grow the duplication baseline to clear a failure.
6. For a failed push or CI check, read its file and line findings in the terminal or the Check workflow. The `featherbase-quality` artifact contains the full JSON report. Update the feature map only when ownership, entry points, or verification move.

## Release a version

When the user asks to release, push a release, or deploy the app, the agent owns the version bump and release checks.

1. Use the root `package.json` as the source of truth for the app version. Choose a patch for fixes and maintenance, a minor for backward compatible features, or a major for a deliberate compatibility break or a `1.0` launch. Use the highest level needed by the release. Keep API route versions and bird data revisions independent.
2. Bump the app version once per release and record the release in [CHANGELOG.md](CHANGELOG.md). Run the checks above and confirm the built **Settings → About** reflects the new version.
3. Create an annotated `v<version>` tag on the verified release commit. With user authorization, push the commit and tag. Never reuse or move a published version tag.
4. After a push, report the Git result. Check Netlify deployment status, served assets, the deployed version, or `/_health` only when the user explicitly requests production verification. This applies to routine pushes and releases.

## Operational boundaries

- Use `.env.template` to document configuration. Keep credentials and live data out of prompts, output, fixtures, and commits.
- Use fixtures for normal coding and verification. Only connect to a live database or run write operations such as `verify-birds`, imports, and migrations when explicitly requested. Keep taxonomy, conservation status, and other disputed claims tied to source evidence.
- Let the Vite plugins regenerate `web/auto-imports.d.ts`, `web/components.d.ts`, and `web/typed-router.d.ts`.
- Bird list card thumbnails live in `web/public/images/thumbs/<serialNumber>.webp` (generated from `../birdImages` via `pnpm thumbs:generate`, requires `cwebp`). Whenever new species images are scraped or replaced, regenerate their thumbnails so Netlify serves the small version (with automatic full-size CDN fallback).
- Get explicit approval before pushing.
