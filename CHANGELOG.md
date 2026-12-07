# Changelog

## 0.1.0

- README walkthrough, hero animation, comparison table and `docs/walkthrough.md` with screenshots from the real app.

- Published under the MIT licence with three example films and a script to rebuild them.

- First release as a standalone repository, using the app as shipped in build 143.
- Source reorganised into `app`, `features`, `components`, `stores`, `lib` and `styles`.
- Unit tests rewritten to bundle from source on every run. The recipe suite now runs all its sections.
- Browser tests moved to `tests/e2e` and run against a local server from `npm test`.
- Lint is oxlint. Formatting is Prettier.
- Comments cleaned up. No change to app behaviour.
