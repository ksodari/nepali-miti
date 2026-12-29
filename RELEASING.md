# Releasing nepali-miti

Standard flow for every release — do not skip steps.

1. Update `CHANGELOG.md`: move Unreleased notes under the new version + date.
2. Bump `version` in `package.json` (semver; festival data updates = minor).
3. Run `npm test` — build + full test suite must pass.
4. Commit to `main` (branch + PR once external contributors join).
5. Tag: `vX.Y.Z` on that commit.
6. Create a GitHub Release from the tag. Notes format: `## What's Changed`
   bullet list, then `**Full Changelog**: <compare link>` at the end.
   Publishing the release triggers `.github/workflows/npm-publish.yml`,
   which tests again and publishes to npm via trusted publishing
   (OIDC, provenance) — no tokens.
7. Verify: `npm view nepali-miti version`, install in a clean folder,
   run a conversion + festival check.
8. Update the website dependency if it should move to the new version.

Never publish from a local machine with a token except as an emergency
fallback; if a token is ever created, delete it right after use.
