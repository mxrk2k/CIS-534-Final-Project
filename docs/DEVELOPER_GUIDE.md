# ITASM Developer Guide

## 1. Overview

ITASM is a Next.js App Router application written in TypeScript and React. The code is organized into page/components, API route handlers, and shared library modules.

## 2. Technology stack

- Next.js 16.4.3
- React 19.3.0
- TypeScript 5
- Tailwind CSS 4
- ESLint 9
- Optional OpenAI API integration for ticket triage
- JSON file persistence in the current runtime implementation

Exact versions are recorded in `package.json` and `package-lock.json`.

## 3. Repository layout

```text
src/
  app/
    api/
      ai-categorize/route.ts
      assets/route.ts
      licenses/route.ts
      state/route.ts
      tickets/route.ts
      users/route.ts
    globals.css
    layout.tsx
    page.tsx
  components/
    HomeWalkthrough3D.tsx
    TicketDetailPanel.tsx
  lib/
    ai-categorizer.ts
    db.ts
    ticket-activity.ts
data/
  itasm.json
  itasm.sqlite
docs/
  PROJECT_REPORT.md
  USER_MANUAL.md
  DEVELOPER_GUIDE.md
  ARCHITECTURE.md
  TEST_PLAN.md
```

The SQLite artifact is not the active persistence layer in the inspected implementation. Runtime reads and writes use JSON through `src/lib/db.ts`.

## 4. Local setup

Requirements:
- Node.js compatible with the installed Next.js release.
- npm.

Commands:

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

Quality commands:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

These commands are documented as the expected checks. Their successful execution must be recorded only after they have actually completed.

## 5. Environment configuration

Optional:
- `OPENAI_API_KEY`: server-side key used by the optional OpenAI ticket categorization path.

Never place secrets in client-side variables such as `NEXT_PUBLIC_*`. Do not commit real environment files. Use a local `.env.local` file for development and the hosting provider's encrypted environment-variable settings for deployment.

## 6. API surface

| Route | Methods | Purpose |
|---|---|---|
| `/api/state` | GET, POST | Read application state; reset to seeded state |
| `/api/users` | GET, POST, PATCH, DELETE | User listing, login/create/signup, role/profile changes, deletion |
| `/api/assets` | GET, POST, PATCH | List, create, and update assets |
| `/api/licenses` | GET, POST, PATCH | List, create, and update license records |
| `/api/tickets` | GET, POST, PATCH | List, create, and update tickets |
| `/api/ai-categorize` | POST | Return triage suggestions |

### API design cautions
The current handlers are prototype endpoints, not a secure public API. Some authorization decisions rely on caller-provided `actorRole`, `actorId`, or related fields. User listing and login responses currently include password-bearing user objects. The state endpoint exposes the full data model, and reset is not protected. These are priority remediation items.

Before production:
1. Introduce server-verified authentication.
2. Derive user ID and role from a signed server-side session, never from request body fields.
3. Define public response DTOs that omit password/hash fields.
4. Restrict state reset to authorized administrators or remove it from production.
5. Add request validation and rate limiting.
6. Add audit logging for privileged changes.

## 7. Data model

Types are declared in `src/lib/db.ts`:
- `User`
- `Asset`
- `License`
- `Ticket`
- `DatabaseState`

Ticket comments are normalized using `src/lib/ticket-activity.ts`. Ticket SLA due dates are calculated by `computeDueAt`.

### Persistence behavior
- Local: JSON file at `data/itasm.json` (or a temporary fallback if the local data directory is not writable).
- Vercel: `/tmp/itasm.json`.

Vercel's temporary filesystem is not a durable shared database. Serverless instances may have isolated or recycled temporary storage. Multiple concurrent requests may also race while reading and rewriting the JSON file. Use a managed database with migrations and transactions before production or multi-user deployment.

## 8. Ticket categorization

`src/lib/ai-categorizer.ts` contains a keyword-based classifier and optional OpenAI-backed logic. The keyword engine scores keyword matches across Hardware, Software, Network, and Access. Priority and request type are inferred from additional keyword lists.

AI suggestions are fallible. Keep human review and allow correction. Avoid sending confidential or personally identifiable ticket contents to third-party AI services unless an appropriate privacy and data-processing review has been completed.

## 9. Development workflow

Use an iterative lifecycle aligned with Sommerville's fundamental process activities:

1. **Specification:** clarify the user problem, actors, functional requirements, quality requirements, constraints, and acceptance criteria.
2. **Design and implementation:** update the architecture/data model, implement the smallest coherent change, and keep UI, route, and domain logic separated.
3. **Validation:** run lint, TypeScript, build, unit/API tests, and manual workflow checks. Record evidence and unresolved defects.
4. **Evolution:** prioritize feedback and defects, preserve backward compatibility where possible, update documentation, and repeat the cycle.

For each change:
- record the requirement or defect being addressed;
- identify impacted routes, components, and data fields;
- add or update tests;
- run available quality checks;
- update relevant user/developer documentation;
- review secrets and data exposure before committing.

## 10. Deployment

The project README describes Vercel deployment. Configure the project root and standard Next.js build settings. Configure `OPENAI_API_KEY` only if the optional integration is needed.

**Do not treat the current Vercel JSON file persistence as durable.** A persistent managed database is a prerequisite for real user data. Do not deploy security-sensitive functionality until authentication, authorization, and response sanitization have been fixed.

## 11. Known technical debt

- Role-based authorization trusts caller-supplied role values in several API routes.
- Passwords are stored in plaintext in seed/runtime JSON data and returned in user API objects.
- Login returns the complete user record.
- Reset and state endpoints are publicly callable.
- Vercel storage is ephemeral.
- JSON read-modify-write operations are not transaction-safe.
- SQLite artifact schema is incomplete/out of sync and is not the active runtime store.
- Automated tests are not currently included in the supplied package scripts.
- Dependency installation and build/lint validation have not yet been completed in the current review environment.
