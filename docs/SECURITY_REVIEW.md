# ITASM Security Review and Remediation Record

**Review date:** 2026-11-27  
**Scope:** Supplied ZIP source archive; this is a source review, not a penetration test.

## Changes made in the working copy

1. `GET /api/users` now maps users through a public response projection that omits `password`.
2. Login, create, update, and delete user responses now omit `password`.
3. `GET /api/state` and the reset response omit password fields from the user collection.
4. The Admin user directory no longer renders the stored password.
5. The create-user success notification no longer prints a password.
6. Production reset is disabled unless `ITASM_ENABLE_DEMO_RESET=true` is explicitly configured.

## Validation performed

- Parsed `data/itasm.json` successfully.
- Confirmed seed data contains 5 users, 8 assets, 6 licenses, and 7 tickets.
- Confirmed seeded user emails and asset tags are unique.
- Confirmed all seeded license usage values satisfy `0 <= used_seats <= total_seats`.
- Ran source assertions confirming password fields are omitted from the identified API response paths and the user table no longer renders `u.password`.

## Outstanding high-risk findings

These changes do **not** make ITASM production-secure:

- User authentication still compares plaintext passwords stored in the JSON database.
- The UI's quick role sign-in is a client-side demo convenience, not a trusted login session.
- Several API routes authorize operations using caller-supplied `actorRole` / `actorId` fields. Those values can be forged by a client.
- Ticket APIs return ticket data without server-side identity-based filtering; internal work-note privacy is not guaranteed by API authorization.
- User creation, role changes, asset/license mutation, and ticket mutation need trusted server-side authorization.
- Reset is still available in production if `ITASM_ENABLE_DEMO_RESET=true`; only enable this on an isolated demo instance.
- JSON file persistence is not transactional or durable shared storage on Vercel `/tmp`.

## Build and test status

`npm ci --ignore-scripts --no-audit --no-fund` was attempted in the execution environment but timed out. ESLint, TypeScript compilation, and the Next.js production build could therefore not be executed. No automated unit/API test suite was present in the supplied package manifest. These checks remain unverified.
