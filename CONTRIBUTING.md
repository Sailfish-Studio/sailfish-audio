# Contributing

Contributions are welcome through issues and pull requests on the Sailfish
Studio repository hosting this package.

A few conventions for this package:

- The source is TypeScript; keep strict typing intact (no `any` escapes).
- Relative imports use explicit `.ts` extensions.
- Add or update a Vitest test for every behavior change.
- Run `bun run typecheck` and `bun run test` before opening a pull request.

The public API (`@sailfish/audio`, built around `AudioEngine`) is treated as
stable; behavior changes to the audio graph need extra care and test coverage.
