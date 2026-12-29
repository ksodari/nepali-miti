# Contributing to nepali-miti

Thanks for helping make a verified Bikram Sambat calendar library.

## Setup

```sh
git clone https://github.com/ksodari/nepali-miti.git
cd nepali-miti
npm install --ignore-scripts
npm test   # builds (ESM + CJS) and runs the test suite
```

Requirements: Node.js 20+. The only dev dependency is TypeScript; the
library itself has zero runtime dependencies and must stay that way.

## Guidelines

- **Security first.** Strict input validation with typed errors, no `eval`
  or dynamic code, no regular expressions built from user input, bounded
  work per call. Add a security-focused test when fixing a hardening issue.
- **Small and tree-shakeable.** Pure functions, `sideEffects: false`, no
  bundled all-years datasets — festival data ships as per-year packs.
- **Tests required.** Every change needs tests; `npm test` must pass.
  Known-date and round-trip tests are the backbone — extend them.
- Keep the public API stable within a major version; note breaking changes
  in `CHANGELOG.md`.

## Contributing festival/holiday data

Data quality is the point of this library, so data contributions have extra
rules:

1. **Every date needs a source.** Link the official source (preferably the
   Ministry of Home Affairs Rajpatra notice or a Nepal Panchanga Nirnayak
   Samiti-approved patro) and cross-check with a second source.
2. Set `verification` honestly: `official`, `provisional`, or `unverified`.
   Never guess a date — if the official notice lists a festival without a
   date, omit it and note that in the data file header.
3. Record `lastChecked` and keep scope accurate (national, regional,
   Kathmandu Valley, women employees, etc.) instead of claiming national.
4. Names, descriptions, and wish messages in English and Nepali
   (Devanagari + romanized name).

## Releasing

Maintainers: follow [RELEASING.md](./RELEASING.md) for every release.

## License of contributions

nepali-miti is dual-licensed: free for noncommercial use under the
[PolyForm Noncommercial License 1.0.0](./LICENSE), with paid commercial
licenses sold by the owner. By contributing, you agree that your
contribution may be distributed under those terms and that the project
owner may commercially license your contribution as part of nepali-miti.
You retain copyright in your contribution. If you cannot agree to this,
please open an issue to discuss before sending code.
