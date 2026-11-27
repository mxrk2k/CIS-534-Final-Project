# ITASM Architecture and Data Model

## 1. Context

ITASM is a browser-based classroom prototype. A browser renders the Next.js React interface and calls Next.js route handlers. Route handlers invoke shared domain/data utilities and return JSON responses.

## 2. Component architecture

```mermaid
flowchart TB
  U[User / Browser]
  UI[Next.js React UI\nDashboard, Tickets, Assets, Licenses, Users]
  API[Next.js Route Handlers\n/api/tickets, assets, licenses, users, state]
  AI[AI Categorization Service\nKeyword engine + optional OpenAI]
  LIB[Domain and Data Utilities\nTypes, validation helpers, activity, SLA]
  JSON[(JSON file store\ndata/itasm.json locally\n/tmp/itasm.json on Vercel)]
  U --> UI
  UI --> API
  API --> LIB
  API --> AI
  LIB --> JSON
```

## 3. Main modules

| Module | Responsibility |
|---|---|
| Presentation | Navigation, dashboard, forms, tables, role-oriented views |
| Ticket management | Ticket creation, queue, assignment, status, comments, work notes |
| Asset management | Asset registration, status, assignment |
| License management | Product/vendor records and seat utilization |
| User management | Demo users, role labels, directory actions |
| AI categorization | Suggested category, priority, and ticket type |
| Data utilities | Seed data, JSON persistence, enrichment, timestamps, due dates |

## 4. Entity relationship model

```mermaid
erDiagram
  USER ||--o{ ASSET : assigned_to
  USER ||--o{ TICKET : creates
  USER o|--o{ TICKET : assigned_to
  USER {
    int id PK
    string name
    string email
    string role
    string department
  }
  ASSET {
    int id PK
    string asset_tag UK
    string name
    string category
    string status
    int assigned_user_id FK
  }
  LICENSE {
    int id PK
    string software_name
    string vendor
    int total_seats
    int used_seats
    date expiration_date
  }
  TICKET {
    int id PK
    string type
    string title
    string description
    string category
    string priority
    string status
    int created_by FK
    int assigned_to FK
    datetime due_at
    datetime created_at
  }
```

Ticket comments/activity are currently stored as a nested collection within each ticket record rather than a separate relational table. Licenses are independent records in the current model.

## 5. Ticket lifecycle

```mermaid
flowchart TD
  A[Ticket submitted] --> B{Type}
  B -->|Incident| C[Open]
  B -->|Service Request| D[Pending approval]
  D --> E[Approved]
  C --> F[In Progress]
  E --> F
  F --> G[Resolved]
  G --> H[Closed]
```

The exact transition validation should be strengthened in a future iteration. The diagram represents the intended high-level workflow, not a formal state-machine enforcement guarantee.

## 6. Deployment and persistence

Locally, the JSON file is read and written under the project's `data` directory when writable. In Vercel, the implementation uses `/tmp/itasm.json`. Temporary serverless storage is not a durable shared datastore. It may be reset or isolated across instances. A managed database and migration strategy are recommended before production use.

The archive also contains `data/itasm.sqlite`, but its schema does not match all fields in the TypeScript domain model and the current runtime utility does not query it. Treat it as a stale artifact until reconciled or removed.

## 7. Security boundaries

The current prototype does not establish a trusted server-side authentication boundary. Client-supplied role/actor fields are used in authorization checks in some handlers. User API responses include password-bearing records. These facts mean the role-oriented UI is demonstrative only and must not be relied upon to protect data or operations.
