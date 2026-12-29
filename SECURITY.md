# Security Policy

## Reporting a vulnerability

Please report security issues privately, not in a public issue:

- Preferred: open a private report via GitHub Security Advisories on this
  repository ("Security" tab → "Report a vulnerability").
- Or email the maintainer: <!-- TODO: maintainer email --> security reports
  to the address listed on the GitHub profile of @ksodari.

Please include: affected version, a minimal reproduction, and impact.
Do not include secrets, tokens, or other people's personal data in a report,
and never post secrets in public issues.

We aim to acknowledge reports within 7 days and to ship a fix or mitigation
for confirmed issues as soon as practical. Please give us reasonable time to
fix before public disclosure.

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x (latest) | ✅ |
| Older | ❌ |

Only the latest release receives security fixes. There are no runtime
dependencies, so the supply-chain surface is limited to the published
package itself; releases are published with npm provenance.

## Scope notes

nepali-miti is a pure date/festival library: no network calls, no `eval`,
no dynamic code, and no regular expressions built from user input. Inputs are
strictly validated with typed errors. Reports about incorrect calendar or
festival data are welcome as normal issues (with a source link) — they are
data bugs, not security vulnerabilities.
