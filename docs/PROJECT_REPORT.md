# IT Asset & Service Management System (ITASM)
## CIS 534 — Software Engineering Project Report

**Author:** Mark D'Souza  
**Application:** IT Asset & Service Management System (ITASM)  
**Implementation:** Next.js App Router, React, TypeScript, JSON-file persistence, optional OpenAI integration  
**Report status:** Initial engineering report; validation results must be updated after executable tests.

---

## 1. Executive summary

ITASM is a web-based prototype for a small organization's IT operations. It brings together hardware inventory, software-license seat tracking, IT incident and service-request handling, role-oriented workflows, AI-assisted ticket triage, and operational summary reporting.

The project is documented using the software process framing in Ian Sommerville, *Software Engineering*, 10th edition. In particular, the work is organized around the four fundamental activities common to software processes: **software specification, software design and implementation, software validation, and software evolution**. These activities are treated as an iterative lifecycle rather than a claim that a single linear process is the only appropriate method.

The current implementation is a classroom demonstration prototype. Its role switcher and demo sign-in are not production-grade identity management. Its deployed persistence mechanism uses a temporary serverless filesystem path and must not be represented as durable multi-user storage.

## 2. Problem statement and project objectives

Organizations need a consistent way to track assigned equipment, software entitlements, and employee support requests. When these activities are fragmented, IT staff may lack a reliable view of asset ownership, license utilization, request status, and support workload.

The project objective is to demonstrate a coherent IT service-management workflow through a single web application. The application is intended to:
- maintain a small hardware asset inventory and assignment state;
- track software products, total seats, used seats, and expiration dates;
- accept incidents and service requests and maintain their workflow status;
- distinguish employee-facing comments from internal work notes in ticket activity;
- provide rule-based or optional AI-assisted category, priority, and request-type suggestions;
- summarize operational data in a dashboard; and
- demonstrate role-oriented user experiences for Admin, IT Staff, and Employee.

## 3. Scope and constraints

### 3.1 In scope
- Dashboard metrics and ticket breakdowns.
- User directory and demo role-oriented sign-in/switching.
- Asset creation, assignment/status updates, and inventory filtering.
- Software-license creation and seat-count updates.
- Ticket submission, categorization, priority, assignment, status changes, and activity entries.
- AI categorization with a local keyword engine and optional OpenAI API integration.
- Seeded demonstration records and reset-to-seed behavior.

### 3.2 Out of scope for this prototype
- Production identity federation, MFA, password reset, and secure session lifecycle.
- Production-grade authorization and audit controls.
- Durable, concurrent, horizontally scalable production persistence.
- Procurement, vendor contract management, financial accounting, and automated endpoint discovery.
- Integrations with enterprise ITSM, asset discovery, HR, or directory platforms.
- A validated machine-learning model or a guarantee that AI triage decisions are correct.

### 3.3 Constraints and assumptions
- The implementation is a Next.js application using the App Router and TypeScript.
- The checked-in data model is represented by four collections: users, assets, licenses, and tickets.
- The JSON store is the active persistence implementation. A SQLite file is present in the supplied project archive, but the current storage functions read and write JSON; the SQLite file is not the active runtime database.
- On Vercel, the storage path is `/tmp/itasm.json`; this is ephemeral and is not suitable for durable production data.
- OpenAI categorization is optional and depends on a server-side `OPENAI_API_KEY`. The local keyword classifier is the fallback.
- The demo dataset contains sample identities and credentials. These must not be reused as real credentials.

## 4. Software specification

This section records the observed product requirements. It is a baseline for review and testing, not a claim that every requirement has already passed validation.

### 4.1 Functional requirements

| ID | Requirement |
|---|---|
| FR-01 | The system shall display summary metrics for assets, license seats, and ticket workload. |
| FR-02 | The system shall display ticket breakdowns by category, priority, and workflow status. |
| FR-03 | The system shall allow an employee-oriented user to submit an incident or service request with a title and description. |
| FR-04 | The system shall suggest a ticket category, priority, and request type using the local keyword engine and, when configured, the optional OpenAI integration. |
| FR-05 | The system shall apply the initial workflow state based on ticket type: incidents begin Open and service requests begin Pending approval. |
| FR-06 | The system shall allow IT Staff/Admin-oriented workflows to update ticket status, category, priority, assignment, and internal work notes. |
| FR-07 | The system shall distinguish public comments from internal work notes in ticket activity. |
| FR-08 | The system shall maintain hardware asset tags, names, categories, statuses, and optional user assignments. |
| FR-09 | The system shall prevent duplicate asset tags during asset creation. |
| FR-10 | The system shall maintain software vendor, product, total seats, used seats, and expiration date. |
| FR-11 | The system shall constrain license seat usage to the available total when updating seat counts. |
| FR-12 | The system shall maintain a user directory with role and department fields. |
| FR-13 | The system shall restore the seeded demonstration dataset through the reset operation. |

### 4.2 Non-functional requirements

| ID | Quality attribute | Requirement / acceptance intent |
|---|---|---|
| NFR-01 | Usability | Primary workflows should be understandable through the dashboard, navigation, forms, filters, and status labels. |
| NFR-02 | Performance | Common screens and API operations should respond promptly for the small demonstration dataset. |
| NFR-03 | Reliability | Invalid requests should return clear errors and should not silently corrupt stored records. |
| NFR-04 | Security | Secrets must not be exposed through public API responses; authorization must be based on trusted server-side identity. |
| NFR-05 | Data integrity | Asset tags should be unique; license usage should remain within valid bounds; ticket references should point to existing users. |
| NFR-06 | Maintainability | Business logic, API handlers, presentation components, and data types should remain separated and documented. |
| NFR-07 | Portability | The application should support local Next.js development and a documented deployment configuration. |
| NFR-08 | Recoverability | Demonstration data should be reproducible from a known seed dataset. |

**Important validation finding:** NFR-04 is not currently satisfied. Several API handlers trust caller-supplied role/actor fields, and user responses include password fields. These are documented as critical limitations and must be addressed before any production use.

## 5. Software design and implementation

### 5.1 Architecture

The application follows a browser-to-Next.js-server architecture:

1. **Presentation layer:** React components in `src/app/page.tsx`, `src/components/TicketDetailPanel.tsx`, and `src/components/HomeWalkthrough3D.tsx`.
2. **API layer:** Next.js route handlers under `src/app/api/` for tickets, assets, licenses, users, state, and AI categorization.
3. **Business/data layer:** `src/lib/db.ts` defines domain types, seed data, enrichment, and JSON read/write behavior; `src/lib/ai-categorizer.ts` implements triage; `src/lib/ticket-activity.ts` handles ticket activity normalization and visibility rules.
4. **Persistence:** local JSON file under `data/itasm.json`; Vercel runtime path `/tmp/itasm.json`.

### 5.2 Domain model

The core domain has four entities:
- **User:** identity label, email, demo password, role, and department.
- **Asset:** unique asset tag, name, category, status, and optional assigned user.
- **License:** software name, vendor, total seats, used seats, and expiration date.
- **Ticket:** type, title, description, category, priority, status, creator, assignee, due date, comments/activity, AI explanation, and creation timestamp.

The supplied SQLite file has tables with a different/incomplete set of columns compared with the TypeScript model. The application currently does not use that SQLite file as its active data store. The JSON data and runtime types should be treated as the current source of truth until persistence is deliberately migrated.

### 5.3 Key workflows

**Ticket workflow**
- User enters title and description.
- Triage engine suggests category, priority, and type.
- Incident tickets begin Open; service requests begin Pending approval.
- Staff-oriented workflow can assign the ticket, update status/priority/category, and append work notes.
- Activity entries preserve system status changes and user comments/notes.

**Asset workflow**
- Staff-oriented user enters asset tag, name, and category.
- Asset tag is normalized to uppercase and checked for duplicates.
- The asset can be assigned to a user or moved among statuses.

**License workflow**
- Staff-oriented user registers a software product and seat capacity.
- Used seats can be adjusted; the API clamps usage between zero and total seats.

### 5.4 AI categorization

The local engine uses keyword matching across Hardware, Software, Network, and Access categories, and keyword lists for priority and service-request type. If configured, the optional OpenAI integration can be used. AI output is advisory and should be reviewed by a human; keyword matching can misclassify ambiguous or multi-topic requests.

## 6. Software validation and testing

Validation should combine static checks, API tests, workflow tests, and manual usability checks.

### 6.1 Planned validation levels
- **Static validation:** TypeScript compilation, ESLint, and Next.js production build.
- **Unit tests:** timestamp/SLA calculations, keyword classification, comment visibility, and data normalization.
- **API tests:** valid/invalid payloads, duplicate asset tags, license seat boundaries, ticket state transitions, and unauthorized access.
- **Integration tests:** create ticket → triage → assign → update status → inspect activity; create asset → assign; create license → allocate seat.
- **System/manual tests:** sign-in/demo role paths, navigation, responsive layout, dashboard metrics, reset behavior, and error states.

### 6.2 Current validation status

| Check | Status |
|---|---|
| Source/archive inspection | Completed |
| Requirements baseline | Documented |
| Architecture and data model inspection | Completed |
| Dependency installation | Attempted; timed out in this environment |
| ESLint | Not yet executed successfully |
| TypeScript/build | Not yet executed successfully |
| Automated unit/API tests | Not yet implemented/executed |
| Live deployment end-to-end tests | Not yet completed |

No passing test result is claimed until the corresponding command or test is actually run.

## 7. Risks and mitigation

| Risk | Severity | Mitigation / decision |
|---|---|---|
| Caller-controlled role fields | Critical | Replace with trusted server-side identity/session checks; until then, label the app as a demo prototype and do not expose sensitive data. |
| Passwords returned by user APIs/login | Critical | Remove password fields from all response DTOs; hash credentials if password authentication remains. |
| Public reset endpoint | High | Restrict reset to an authenticated administrator or disable it outside demo mode. |
| Ephemeral Vercel filesystem | High | Use a managed persistent database for durable deployment; do not promise persistence across serverless instances. |
| JSON file concurrent writes | High | Use transactional database storage before multi-user or production deployment. |
| SQLite/JSON schema drift | Medium | Choose one persistence layer and implement migrations; remove stale database artifact or synchronize it. |
| AI misclassification | Medium | Keep human review and allow staff correction; test representative and ambiguous inputs. |
| Missing automated test suite | Medium | Add repeatable tests for business rules and API behavior. |

## 8. Software evolution and future work

The most responsible evolution path is incremental:
1. Establish a stable baseline and automated checks.
2. Separate public DTOs from internal user records and stop returning passwords.
3. Implement server-verified authentication and role-based authorization.
4. Replace ephemeral JSON persistence with a managed database and schema migrations.
5. Add automated unit, API, and browser-level tests.
6. Improve observability, validation, accessibility, and deployment documentation.
7. Consider integrations and advanced reporting only after core data/security concerns are resolved.

## 9. Conclusion

ITASM demonstrates an integrated set of IT asset and service-management workflows in a single web application. It provides a useful basis for demonstrating software specification, design and implementation, validation planning, and software evolution. The current implementation is best characterized as a classroom prototype, not a production-ready ITSM platform. The most important remaining work is security hardening, durable persistence, and repeatable validation.

## 10. References

- Sommerville, Ian. *Software Engineering*, 10th edition. Pearson. The report uses the textbook's fundamental software process activities—specification, design and implementation, validation, and evolution—as its lifecycle organization.
- Next.js documentation: https://nextjs.org/docs
- Vercel Functions documentation: https://vercel.com/docs/functions
