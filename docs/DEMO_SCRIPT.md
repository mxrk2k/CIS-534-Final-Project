# ITASM Classroom Demonstration Script

**Course:** CIS 534 — Software Engineering  
**Suggested duration:** 7–9 minutes  
**Application:** https://itasm-app.vercel.app/

> Rehearse this script against the exact deployed build before presenting. Screen labels and sample data may differ from this guide. Do not enter real personal, employee, or company data.

## 1. Opening (30–45 seconds)

“ITASM is an IT Asset and Service Management System prototype. It brings together three related operational areas: hardware inventory, software-license utilization, and incident/service-request handling. The goal was to demonstrate a complete software-engineering lifecycle—not simply to build screens—so the project is documented through requirements, design, implementation, validation, and planned evolution.”

## 2. Explain the problem and users (45 seconds)

“Without a centralized view, an IT team can struggle to answer basic questions: which devices are assigned, how many software seats remain, what support requests are open, and who is responsible for them. ITASM models three role perspectives: Admin, IT Staff, and Employee. The role-oriented views are for classroom workflow demonstration and should not be confused with production-grade identity security.”

## 3. Dashboard (60 seconds)

**Show:** Dashboard and its summary cards/charts.

**Explain:**
- The dashboard provides a high-level operational snapshot.
- Asset, license, and ticket summaries are intended to help staff identify workload and capacity.
- The dashboard is the starting point for navigating to the operational modules.

**Engineering connection:** This is the presentation layer consuming application data. The dashboard requirements are FR-01 and FR-02.

## 4. Asset management (60–75 seconds)

**Show:** Asset inventory.

**Demonstrate:** Search/filter the inventory. If the demo data permits, open an asset and show its asset tag, category, status, and assignment. If safe and rehearsed, create a clearly fictional asset.

**Explain:** Asset tags provide an identifier; assignment and status make the inventory operationally useful. Duplicate asset tags should be rejected.

**Engineering connection:** FR-08 and FR-09; data-integrity validation includes duplicate-tag handling.

## 5. Software licenses (60–75 seconds)

**Show:** License inventory and seat utilization.

**Demonstrate:** Select a software product and point out total seats, used seats, and expiration date. If rehearsed, adjust usage within the valid range.

**Explain:** The module makes license capacity visible and should prevent usage from going below zero or exceeding total seats.

**Engineering connection:** FR-10 and FR-11; boundary-value tests are TC-08 and TC-09.

## 6. Ticket lifecycle (2 minutes)

**Show:** Ticket list and ticket detail panel.

**Demonstrate:**
1. Open an existing ticket or create a fictional incident with a clear title and description.
2. Show the suggested category, priority, and request type.
3. Explain the distinction between an incident and a service request.
4. If the current demo role allows it, assign the ticket or update its status.
5. Show the activity timeline and distinguish public comments from internal work notes.

**Explain:** Ticket creation, triage, assignment, status updates, and activity history represent a small but coherent IT support workflow. AI/keyword categorization is advisory; staff should review the suggestion.

**Engineering connection:** FR-03 through FR-07. The end-to-end test is create → triage → assign → update → inspect activity.

## 7. Architecture and Sommerville lifecycle (60–90 seconds)

**Explain using the architecture document:**
- React/Next.js presentation layer;
- Next.js route handlers as the API layer;
- TypeScript domain/data utilities for business rules;
- JSON-file persistence in the supplied implementation.

“Using Sommerville’s process framing, we identify requirements during specification, translate them into architecture and implementation, validate the result with tests and reviews, and use the findings to plan evolution. These activities are iterative: test findings can send us back to implementation or design.”

**Show:** docs/PROJECT_REPORT.md, docs/ARCHITECTURE.md, and docs/TEST_PLAN.md in GitHub if asked for evidence.

## 8. Testing, limitations, and responsible engineering (60–90 seconds)

Be candid:
- The current app is a classroom prototype, not a production ITSM platform.
- The inspected implementation has security limitations, including caller-controlled role information and password-bearing user responses; these must be fixed before production use.
- JSON storage on Vercel's temporary filesystem is not durable shared storage.
- A planned test case is not the same as an executed passing test. Report only checks that were actually run and passed.

“This is part of the software-engineering result: validation identifies gaps, and the evolution plan prioritizes security, durable persistence, and automated tests before expanding functionality.”

## 9. Closing (20–30 seconds)

“ITASM demonstrates how requirements, architecture, implementation, validation, risk management, and evolution fit together in a practical application. The next engineering increment is to establish trusted authentication and authorization, migrate to durable database storage, and complete repeatable automated testing.”

---

## Presenter checklist

- [ ] Open the live deployment and verify it loads.
- [ ] Confirm the demo account/role flow works; never assume it will.
- [ ] Prepare fictional sample values for any create/update action.
- [ ] Verify dashboard, asset, license, and ticket screens before class.
- [ ] Rehearse one ticket lifecycle from start to finish.
- [ ] Keep GitHub documentation open in a second tab.
- [ ] Know which tests were actually executed and their results.
- [ ] Do not claim production readiness, durable persistence, or passing tests without evidence.
- [ ] Have screenshots or a local fallback ready in case the hosted demo is unavailable.
