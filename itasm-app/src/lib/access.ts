import type { DatabaseState, Ticket, TicketPriority, User } from "@/lib/db";
import { formatTicketNumber } from "@/lib/ticket-activity";

/** Stored timestamps are UTC wall-clock strings: "YYYY-MM-DD HH:mm:ss". */
function parseStoredTime(value: string): Date {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized)
    ? normalized
    : `${normalized}Z`;
  const parsed = new Date(withZone);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function ticketVisibleToUser(ticket: Ticket, user: User): boolean {
  if (user.role === "Admin") return true;
  if (user.role === "Employee") return ticket.created_by === user.id;
  if (user.role === "Manager") return ticket.status === "Pending approval";
  if (ticket.assigned_to === user.id) return true;
  const stillOpen = ticket.status !== "Resolved" && ticket.status !== "Closed";
  return ticket.assigned_to == null && stillOpen;
}

export function scopeTickets(
  state: DatabaseState,
  actorId: number | null
): Ticket[] {
  if (actorId == null) return state.tickets;
  const user = state.users.find((candidate) => candidate.id === actorId);
  if (!user) return [];
  if (user.role === "Admin") return state.tickets;
  return state.tickets.filter((ticket) => ticketVisibleToUser(ticket, user));
}

export function actorIdFrom(request: Request): number | null {
  const raw = new URL(request.url).searchParams.get("actorId");
  if (raw == null || raw.trim() === "") return null;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

export function isPastDue(ticket: { status: string; due_at?: string }): boolean {
  if (!ticket.due_at || ticket.status === "Resolved" || ticket.status === "Closed") {
    return false;
  }
  return Date.now() > parseStoredTime(ticket.due_at).getTime();
}

export type SlaState = "On track" | "At risk" | "Breached";

export function slaState(ticket: {
  status: string;
  created_at: string;
  due_at?: string;
  priority: TicketPriority;
}): SlaState | null {
  if (ticket.status === "Resolved" || ticket.status === "Closed") return null;
  if (!ticket.due_at) return null;
  const start = parseStoredTime(ticket.created_at).getTime();
  const due = parseStoredTime(ticket.due_at).getTime();
  const now = Date.now();
  if (now > due) return "Breached";
  const windowMs = Math.max(due - start, 1);
  const left = due - now;
  if (left / windowMs < 0.25) return "At risk";
  return "On track";
}

export interface DeskNotification {
  id: string;
  ticketId: number;
  text: string;
}

export function notificationsForUser(
  user: User,
  tickets: Ticket[]
): DeskNotification[] {
  const items: DeskNotification[] = [];
  for (const ticket of tickets) {
    if (!ticketVisibleToUser(ticket, user)) continue;
    const number = formatTicketNumber(ticket);
    const open = ticket.status !== "Resolved" && ticket.status !== "Closed";
    if (ticket.assigned_to === user.id && open) {
      items.push({
        id: `assign-${ticket.id}`,
        ticketId: ticket.id,
        text: `${number} is assigned to you.`,
      });
    }
    if (
      ticket.status === "Pending approval" &&
      (user.role === "Manager" || user.role === "Admin")
    ) {
      items.push({
        id: `pending-${ticket.id}`,
        ticketId: ticket.id,
        text: `${number} is waiting for approval.`,
      });
    }
    if (
      ticket.status === "Pending IT approval" &&
      (user.role === "IT Staff" || user.role === "Admin")
    ) {
      items.push({
        id: `it-approve-${ticket.id}`,
        ticketId: ticket.id,
        text: `${number} is waiting for IT approval.`,
      });
    }
    if (
      ticket.created_by === user.id &&
      (ticket.status === "Approved" || ticket.status === "Pending IT approval")
    ) {
      items.push({
        id: `moved-${ticket.id}-${ticket.status}`,
        ticketId: ticket.id,
        text: `${number} moved forward after approval.`,
      });
    }
    if (isPastDue(ticket)) {
      items.push({
        id: `due-${ticket.id}`,
        ticketId: ticket.id,
        text: `${number} is past due.`,
      });
    }
  }
  return items;
}
