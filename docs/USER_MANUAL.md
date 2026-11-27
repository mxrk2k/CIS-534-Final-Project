# ITASM User Manual

## 1. Purpose

This manual explains how to use the IT Asset & Service Management System (ITASM) classroom demonstration. ITASM provides a dashboard, ticket management, hardware inventory, software-license tracking, and a user directory.

> **Demonstration-only notice:** The current sign-in and role-switching features are prototype conveniences, not secure production authentication. Use only the supplied sample data. Do not enter real passwords, confidential employee information, or production asset records.

## 2. Getting started

### Open the application
- Deployed demonstration: https://itasm-app.vercel.app/
- Local development: run `npm install` and `npm run dev`, then open http://localhost:3000.

### Demo roles
The application presents three role-oriented experiences:
- **Admin:** intended to demonstrate broad administration and user-directory management.
- **IT Staff:** intended to demonstrate service-desk, asset, and license operations.
- **Employee:** intended to demonstrate ticket submission and employee-facing ticket activity.

The application source includes demo sign-in accounts. Consult the local demo credential instructions supplied by the project owner. Do not publish or reuse demo passwords outside the classroom environment.

## 3. Navigation

The main navigation provides:
- **Dashboard:** operational metrics and ticket breakdowns.
- **Tickets:** service-desk queue and ticket details.
- **New Ticket:** submit an incident or service request.
- **Hardware Assets:** browse, register, and update inventory records.
- **Software Licenses:** track seat allocation and expiration dates.
- **Users & Roles:** inspect the sample user directory and demonstrate role-oriented administration.

Available navigation and actions may vary according to the selected demo role.

## 4. Dashboard

The dashboard summarizes:
- total hardware assets and assignment/availability counts;
- license-seat utilization;
- open/active tickets;
- resolved/closed tickets;
- ticket distribution by category, priority, and status; and
- recent ticket and license information.

Use the dashboard as the starting point for the classroom walkthrough. Counts are calculated from the current application dataset.

## 5. Working with tickets

### Submit a ticket
1. Open **New Ticket**.
2. Enter a concise title describing the issue or request.
3. Add enough detail for IT staff to understand the impact and context.
4. Use **AI Auto-Categorize** to request a suggested category, priority, request type, and explanation.
5. Review the suggestion; it is advisory and may be wrong.
6. Submit the ticket.

Incidents begin in **Open**. Service requests begin in **Pending approval**.

### Review and update tickets
1. Open **Tickets** and locate the relevant record.
2. Open the ticket detail view.
3. Staff-oriented workflows can update status, category, priority, and assignee.
4. Add a customer-facing comment when communicating with the requester.
5. Add a work note for internal IT activity. Work notes are intended for staff visibility, unlike public comments.

The ticket activity timeline records status changes and comments/notes. Priority affects the calculated due-time target in the current implementation: High = 4 hours, Medium = 24 hours, Low = 72 hours from ticket creation.

## 6. Hardware assets

The **Hardware Assets** view displays inventory information such as asset tag, device name, category, status, and assigned user.

To register an asset:
1. Open **Hardware Assets**.
2. Use the add/register action.
3. Enter a unique asset tag, device name, and category.
4. Select an initial status and optional assignee if available.
5. Save the record.

Asset tags are normalized to uppercase. Duplicate tags are rejected. Available statuses include Available, Assigned, Maintenance, and Retired. Assignment and status should be kept consistent.

## 7. Software licenses

The **Software Licenses** view displays software name, vendor, total seats, used seats, and expiration date.

To add a license:
1. Open **Software Licenses**.
2. Use the add-license action.
3. Enter the product name, vendor, total seats, and expiration date.
4. Save the record.

Seat controls allow used-seat counts to be adjusted. The API constrains used seats to the range from zero through total seats.

## 8. Users and roles

The **Users & Roles** view displays sample user names, email addresses, roles, and departments. Admin-oriented controls demonstrate user provisioning and role changes.

The role switcher is a classroom simulation. It must not be interpreted as a secure permission boundary. Do not use it to protect real information or operational actions.

## 9. Resetting demonstration data

The application includes a reset-to-seed demonstration action. Reset restores the predefined sample records and discards changes made to the current demo dataset. Use it before a rehearsal or after a walkthrough if a clean starting state is required.

## 10. Troubleshooting

| Symptom | Suggested action |
|---|---|
| Page remains on loading state | Refresh once; if it persists, check the deployment and browser console. |
| Ticket or asset does not appear | Refresh the view and verify the action returned a successful response. |
| Duplicate asset tag error | Use a different unique tag. |
| AI categorization unavailable | Continue with manual category/priority selection; the local keyword engine is the fallback when configured. |
| Changes disappear after deployment restart | Expected limitation of the current temporary Vercel filesystem persistence; do not rely on deployed data as durable. |
| Unexpected role permissions | Remember that role switching is a demo feature, not production authentication. |

## 11. Safe-use limitations

ITASM in its current form is a classroom prototype. It has known security and persistence limitations documented in the project report. Do not use it for real employee credentials, confidential tickets, production inventory, or license compliance decisions.
