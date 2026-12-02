# IT Asset & Service Management System (ITASM)

**Course**: CIS 534 — Software Engineering  
**Author**: Mark D'Souza  

A clean, lightweight web application for tracking company hardware devices, software licenses, and IT support tickets (incidents and service requests) with built-in AI ticket categorization and a summary reporting dashboard.

---

## 1. Quick Start (Run on Localhost)

```bash
npm install
npm run dev
```

Then open **http://localhost:3000** (or **http://127.0.0.1:43123** in the live preview environment).

Zero manual database setup is required: on first run, the app automatically initializes and seeds `./data/itasm.json` and `./data/itasm.sqlite` with realistic demo users, hardware assets, software licenses, and tickets.

---

## 2. Deploying to Vercel

This project is 100% ready for one-click deployment to **Vercel**:

1. Push this repository to GitHub or run `npx vercel`.
2. Build Command: `npm run build` (standard Next.js build).
3. **Serverless Storage Compatibility**:
   - On `localhost`, mutations persist to `./data/itasm.json` and sync to `./data/itasm.sqlite`.
   - On Vercel (`process.env.VERCEL`), the storage layer automatically switches to `/tmp/itasm.json` seeded with the initial demo dataset so all create/update operations (submitting tickets, adding assets, adjusting license seats, switching roles, and resetting demo data) work seamlessly in serverless functions without filesystem errors.
4. **Optional OpenAI Integration**:
   - Set `OPENAI_API_KEY` in Vercel Environment Variables to use `gpt-4o-mini` for ticket triage.
   - If `OPENAI_API_KEY` is not set, the built-in keyword classification engine runs automatically with zero external dependencies.

---

## 3. Core Architecture (5 Modules & 4 Tables)

### Database Schema (`src/lib/db.ts`)
1. **`Users`**: `id`, `name`, `email`, `role` (`Admin`, `IT Staff`, `Employee`), `department`
2. **`Assets`**: `id`, `asset_tag`, `name`, `category`, `status` (`Available`, `Assigned`, `Maintenance`, `Retired`), `assigned_user_id`
3. **`Licenses`**: `id`, `software_name`, `vendor`, `total_seats`, `used_seats`, `expiration_date`
4. **`Tickets`**: `id`, `type` (`Incident`, `Service Request`), `title`, `description`, `category` (`Hardware`, `Software`, `Network`, `Access`), `priority` (`Low`, `Medium`, `High`), `status` (`Open`, `In Progress`, `Resolved`, `Closed`), `created_by`, `ai_explanation`

### 5 Application Modules (`src/app/page.tsx` & `src/app/api/*`)
- **Module 1 — User Management & Role Login**:
  - 1-click role switcher in the top header (`Admin`, `IT Staff`, `Employee`) plus a full Sign-In modal (`admin@company.com`, `it@company.com`, `employee@company.com`) and Admin user provisioning table.
- **Module 2 — Asset & Software License Management**:
  - **Hardware Assets**: Filterable inventory table where IT Staff/Admins can register devices, assign them to employees, or update statuses.
  - **Software Licenses**: Seat utilization progress bars (`used_seats / total_seats`), expiration dates, and `+1 / -1` seat allocation controls.
- **Module 3 — Incident & Service Request Management**:
  - Ticket submission form for employees and filterable service desk queue where IT Staff/Admins advance tickets from `Open` $\rightarrow$ `In Progress` $\rightarrow$ `Resolved` $\rightarrow$ `Closed`.
- **Module 4 — AI Assistance Module (`src/lib/ai-categorizer.ts`)**:
  - **AI Auto-Categorize** button inside the New Ticket form that reads the title and description and fills in the suggested **Category**, **Priority**, **Request Type**, and a plain-English rationale.
- **Module 5 — Reporting Dashboard**:
  - Live summary cards (Total Hardware Assets, License Seats Used, Open/Active Tickets, Resolved/Closed Tickets) and visual breakdowns by category, priority, and workflow status.

---

## 4. Live Classroom Demo Walkthrough (2 Minutes)

1. **Dashboard Overview**: Start on the **Dashboard** tab to show live KPI counts and ticket/license breakdowns.
2. **Role Switching (Module 1)**: Click **Employee** in the top header's 1-Click Role Switcher (or open the Sign-In modal) to view the app as `Jordan Taylor (employee@company.com)`.
3. **Submit Ticket with AI Auto-Categorize (Modules 3 & 4)**:
   - Open **Tickets & AI Triage**.
   - Enter Title: `Cannot connect to office WiFi` and Description: `Laptop keeps dropping the 5GHz wireless network on the 3rd floor`.
   - Click **AI Auto-Categorize** — watch it automatically select **Category: Network** and **Priority: High** with an explanation. Click **Submit Ticket**.
4. **Work Ticket & Manage Inventory as IT Staff (Modules 2 & 3)**:
   - Switch role to **IT Staff** (`it@company.com`) in the header.
   - Change the new ticket's status from `Open` to `Resolved`.
   - Visit **Hardware Assets** to add or assign a laptop, and **Software Licenses** to allocate a seat (`+`).
5. **Reset Anytime**: Click **Reset Demo Data** in the top-right header at any time to restore the clean initial seed state.
