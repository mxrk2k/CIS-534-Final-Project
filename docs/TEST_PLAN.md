# ITASM Test Plan

## 1. Purpose

This plan defines how ITASM should be validated against its functional and quality requirements. Test results must be recorded only after execution in a reproducible environment.

## 2. Test strategy

| Level | Focus | Evidence |
|---|---|---|
| Static checks | ESLint, TypeScript, production build | Command output and exit code |
| Unit | SLA due dates, ticket activity visibility, keyword classifier, normalization | Automated test report |
| API | Payload validation, duplicate tags, seat bounds, ticket updates, reset access | HTTP status/body assertions |
| Integration | Complete ticket, asset, and license workflows | Repeatable test sequence |
| System/manual | Navigation, dashboard, responsive UI, role-oriented demo, reset | Checklist with screenshots/notes |
| Security | Password exposure, role spoofing, public reset, data isolation | Negative tests and remediation evidence |

## 3. Functional test cases

| ID | Scenario | Steps / input | Expected result |
|---|---|---|---|
| TC-01 | Dashboard loads | Open Dashboard | Summary metrics and breakdowns render from current data. |
| TC-02 | Submit incident | Submit a titled/ described incident | New ticket is created with Incident type and Open status unless explicitly overridden by supported UI. |
| TC-03 | Submit service request | Submit a request matching service-request intent | Ticket is created with Service Request type and Pending approval status. |
| TC-04 | AI keyword categorization | Submit a network issue mentioning Wi-Fi/connectivity | Network category is suggested; priority/type are returned with explanation. |
| TC-05 | Empty ticket validation | Submit without title or description | API returns HTTP 400 and a useful error. |
| TC-06 | Duplicate asset tag | Create two assets with same tag (case-insensitive) | Second request is rejected. |
| TC-07 | Asset assignment | Assign an asset to a valid user | Asset assignment and enriched assignee display update. |
| TC-08 | License seat upper bound | Increase used seats above total | Used seats do not exceed total. |
| TC-09 | License seat lower bound | Decrease used seats below zero | Used seats do not become negative. |
| TC-10 | Ticket status update | Staff updates a ticket status | Status changes and system activity entry is recorded. |
| TC-11 | Ticket work note | Staff adds an internal note | Note is recorded as work_note and is not exposed to employee view if visibility filtering is applied. |
| TC-12 | Ticket comment | Ticket owner adds a public comment | Comment is recorded and associated with ticket. |
| TC-13 | Reset data | Invoke reset in demo environment | Seed dataset is restored. |
| TC-14 | Invalid asset payload | Omit required asset fields | API returns HTTP 400. |

## 4. Security test cases (currently expected to expose defects)

| ID | Scenario | Expected secure behavior | Current review concern |
|---|---|---|---|
| SEC-01 | Request user list | Password/hash fields are never returned | Current GET response returns raw user objects. |
| SEC-02 | Login response | Response contains only safe user/session data | Current response returns matched user object including password. |
| SEC-03 | Spoof Admin role | Caller cannot gain admin privileges by sending actorRole=Admin | Several routes trust caller-supplied role values. |
| SEC-04 | Public state reset | Unauthenticated caller cannot reset shared data | Current reset handler has no authorization check. |
| SEC-05 | Public state read | Sensitive user fields are not exposed | Current state handler returns full state. |
| SEC-06 | Deployed persistence | Changes persist reliably across instances/restarts | Current Vercel /tmp storage is ephemeral. |

## 5. Execution record

**Review date:** 2026-11-27

| Check | Result | Notes |
|---|---|---|
| Archive and source inspection | Completed | Source tree, route handlers, data model, and seed data inspected. |
| npm dependency installation | Inconclusive | `npm ci --ignore-scripts --no-audit --no-fund` timed out in the review environment. |
| ESLint | Not run | Dependencies were not installed. |
| TypeScript | Not run | Dependencies were not installed. |
| Production build | Not run | Dependencies were not installed. |
| Automated test suite | Not present / not run | No test script or test suite was present in the supplied package manifest. |
| Live browser test | Incomplete | Deployment did not render beyond its loading state in the available inspection. |

## 6. Exit criteria

Before presenting the application as validated:
- all critical functional tests should pass;
- critical security defects should be fixed or clearly constrained to a non-sensitive isolated demo;
- lint, TypeScript, and production build should complete successfully;
- the main ticket, asset, and license workflows should be demonstrated end-to-end;
- the report and user manual should match the final implementation;
- known limitations and failed tests should be disclosed.


## 7. Follow-up source review (2026-11-27)

The working-copy hardening pass removed password fields from user/state API response projections, removed the password column from the Admin user table, and guarded production reset behind `ITASM_ENABLE_DEMO_RESET=true`. Seed-data integrity assertions and source-level assertions passed. This is not a complete authorization remediation: caller-controlled role fields, plaintext password storage, quick role sign-in, and ticket data exposure remain outstanding. Dependency installation timed out, so lint, full type-check, and build remain unverified. A standalone TypeScript transpile parser successfully parsed all 13 TS/TSX files with zero syntax diagnostics; full type-check remains blocked by missing type packages. See `SECURITY_REVIEW.md`.
