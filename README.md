# IT Asset & Service Management System (ITASM)

**Course:** CIS 534 — Software Engineering  
**Textbook process basis:** Ian Sommerville, *Software Engineering*, 10th edition  
**Application:** [ITASM live demo](https://itasm-app.vercel.app/)

ITASM is a classroom web application for demonstrating IT asset inventory, software-license seat tracking, incident and service-request workflows, AI-assisted ticket triage, and operational reporting.

## Project documentation

The documentation is organized around the fundamental software process activities discussed in Sommerville:

| Document | Purpose |
|---|---|
| [Project Report](docs/PROJECT_REPORT.md) | Problem, scope, requirements, design, implementation, validation, risks, and evolution |
| [User Manual](docs/USER_MANUAL.md) | Instructions for the classroom demonstration |
| [Developer Guide](docs/DEVELOPER_GUIDE.md) | Architecture, setup, API surface, data model, development, and deployment |
| [Architecture & Data Model](docs/ARCHITECTURE.md) | Component architecture, entity relationships, and ticket lifecycle |
| [Test Plan](docs/TEST_PLAN.md) | Functional, integration, system, and security test cases |\n| [Security Review](docs/SECURITY_REVIEW.md) | Remediations, remaining risks, and validation evidence |\n| [Demo Script](docs/DEMO_SCRIPT.md) | Timed presentation walkthrough and presenter checklist |

## Technology

- Next.js App Router
- React and TypeScript
- Tailwind CSS
- JSON-file data store in the current implementation
- Keyword-based ticket classification with optional OpenAI integration

## Local setup

Requires a compatible Node.js version and npm.

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

Quality checks:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Application modules

1. Dashboard and operational summaries
2. User directory and demo role-oriented views
3. Hardware asset inventory
4. Software license and seat tracking
5. Incident and service-request management
6. AI-assisted ticket categorization

## Important limitations

This repository's documentation reflects the inspected source archive. The application is a classroom prototype, not a production ITSM system.

- The role switcher and demo sign-in are not production authentication.
- The current API has security issues documented in the project report and test plan, including password-bearing user responses and authorization decisions based on caller-supplied role data.
- Local runtime persistence uses JSON. On Vercel the configured path is `/tmp/itasm.json`, which is temporary and not durable shared storage.
- The archive contains a SQLite file, but the active runtime data utility reads and writes JSON; the SQLite artifact is not the active database.
- Do not enter real credentials, confidential employee information, or production asset records.
- Test commands are listed as expected checks; consult the test plan for the checks that have and have not been executed.

## Repository structure

```text
src/
  app/                 Next.js UI and API route handlers
  components/           Reusable React components
  lib/                  Domain, data, ticket activity, AI triage
data/                   Seed/demo data artifacts
docs/                   Project and engineering documentation
```

## Software process approach

The project uses an iterative lifecycle:
1. Software specification
2. Software design and implementation
3. Software validation
4. Software evolution

See the [Project Report](docs/PROJECT_REPORT.md) for the requirements baseline, risks, validation plan, and evolution priorities.
