# Express API

The [API contract](../docs/API.md) describes the public routes and their existing behavior.

- Declare literal routes before `/:id` in the bird router. Validate request parameters through Joi and read them from `req.validated`. Express 5 exposes request query and path parameters through getters.
- Validate and translate HTTP concerns at the route and controller layers. Keep selection, query construction, and aggregation rules in the service. Use the existing repositories for MongoDB access.
- Keep list projections small. Bird detail and the daily pick can attach image metadata. Use `src/constants/common.js` for CDN configuration shared by image delivery and the content security policy.
- Keep the public HTTP API read-only; catalog writes and verification updates run through the CLI scripts in `src/scripts/`.
- Use the standalone or serverless app entry point as appropriate. For route tests, reuse the serverless invocation pattern in [`dailyBird.test.js`](tests/dailyBird.test.js) to exercise real routing with fixture data and no open port or database.
