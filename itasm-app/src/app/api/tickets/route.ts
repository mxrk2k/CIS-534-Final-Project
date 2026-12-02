import { NextResponse } from "next/server";
import {
  readDb,
  writeDb,
  Ticket,
  CommentKind,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  TicketType,
  UserRole,
  computeDueAt,
  formatTimestamp,
  initialStatusForType,
  isStaffRole,
} from "@/lib/db";
import { categorizeTicketAI } from "@/lib/ai-categorizer";
import { actorIdFrom, scopeTickets } from "@/lib/access";

const APPROVAL_STATUSES: TicketStatus[] = [
  "Pending approval",
  "Pending IT approval",
  "Approved",
];

const TICKET_TYPES: TicketType[] = [
  "Incident",
  "Service Request",
  "Problem",
  "Change",
];

const TICKET_CATEGORIES: TicketCategory[] = [
  "Hardware",
  "Software",
  "Network",
  "Access",
];

function categorySavedAtCreation(
  value: string | undefined,
  fallback: TicketCategory
): TicketCategory {
  const saved = (value || "").trim().toLowerCase();
  return (
    TICKET_CATEGORIES.find((category) => category.toLowerCase() === saved) ||
    fallback
  );
}

export async function GET(request: Request) {
  const state = readDb();
  return NextResponse.json({
    tickets: scopeTickets(state, actorIdFrom(request)),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      type,
      title,
      description,
      category,
      priority,
      created_by,
      ai_explanation,
      approval_flow,
    } = body as {
      type?: TicketType;
      title: string;
      description: string;
      category?: TicketCategory;
      priority?: TicketPriority;
      created_by: number;
      ai_explanation?: string;
      approval_flow?: string;
    };

    if (!title?.trim() || !description?.trim()) {
      return NextResponse.json(
        { error: "Title and description are required." },
        { status: 400 }
      );
    }

    const aiSuggestion = await categorizeTicketAI(title, description);
    const resolvedType: TicketType =
      type && TICKET_TYPES.includes(type)
        ? type
        : aiSuggestion.suggestedType || "Incident";
    const resolvedCategory = categorySavedAtCreation(
      category,
      aiSuggestion.category
    );
    const resolvedPriority: TicketPriority = priority || aiSuggestion.priority;
    const resolvedExplanation = ai_explanation || aiSuggestion.explanation;

    const state = readDb();
    const nextId =
      state.tickets.reduce((max, t) => (t.id > max ? t.id : max), 0) + 1;

    const nowStr = formatTimestamp();
    const status = initialStatusForType(resolvedType);
    const creatorId = Number(created_by || 3);
    const creator = state.users.find((user) => user.id === creatorId);
    const who = creator?.name || "Requester";
    const waits = resolvedType === "Service Request" || resolvedType === "Change";
    const laptopFlow = approval_flow === "laptop" && waits ? "laptop" : undefined;
    const newTicket: Ticket = {
      id: nextId,
      type: resolvedType,
      title: title.trim(),
      description: description.trim(),
      category: resolvedCategory,
      priority: resolvedPriority,
      status,
      created_by: creatorId,
      assigned_to: null,
      due_at: computeDueAt(nowStr, resolvedPriority),
      approval_flow: laptopFlow,
      comments: [
        {
          author: "System",
          text: waits
            ? `${who} submitted this request. Status set to Pending approval.`
            : `${who} submitted this ticket. Status set to ${status}.`,
          at: nowStr,
          kind: "system",
        },
        {
          author: "System",
          text:
            laptopFlow === "laptop"
              ? "Notice sent to the manager. A second notice goes to IT after the manager approves."
              : waits
                ? "Notice sent to the manager about the approval."
                : "Notice sent to the service desk.",
          at: nowStr,
          kind: "system",
        },
      ],
      ai_explanation: resolvedExplanation,
      created_at: nowStr,
    };

    state.tickets.push(newTicket);
    const updated = writeDb(state);
    const enriched = updated.tickets.find((t) => t.id === nextId);

    return NextResponse.json({ ticket: enriched, aiSuggestion }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create ticket";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const {
      id,
      status,
      category,
      priority,
      assigned_to,
      comment,
      commentKind,
      actorRole,
      actorName,
      actorId,
    } = body as {
      id: number;
      status?: TicketStatus;
      category?: TicketCategory;
      priority?: TicketPriority;
      assigned_to?: number | null;
      comment?: string;
      commentKind?: CommentKind;
      actorRole?: UserRole;
      actorName?: string;
      actorId?: number;
    };

    if (!id) {
      return NextResponse.json({ error: "Ticket id is required." }, { status: 400 });
    }

    const note = comment?.trim() ?? "";
    const entryKind: CommentKind =
      commentKind === "comment" || commentKind === "work_note"
        ? commentKind
        : "work_note";
    const assigning = assigned_to !== undefined;
    const staff = isStaffRole(actorRole);
    const isEmployee = actorRole === "Employee";
    const isManager = actorRole === "Manager";
    const recordChange = Boolean(status || category || priority || assigning);
    let nextStatus = status;

    if (isEmployee && recordChange) {
      return NextResponse.json(
        { error: "Employees cannot update tickets." },
        { status: 403 }
      );
    }
    if (isEmployee && note && entryKind !== "comment") {
      return NextResponse.json(
        { error: "Employees cannot post work notes." },
        { status: 403 }
      );
    }
    if (isManager && (assigning || category || priority || (note && entryKind === "work_note"))) {
      return NextResponse.json(
        { error: "Managers can approve a waiting request or add a comment." },
        { status: 403 }
      );
    }
    if (note && entryKind === "work_note" && !staff) {
      return NextResponse.json(
        { error: "Only IT Staff and Admin can add work notes." },
        { status: 403 }
      );
    }
    if (assigning && !staff) {
      return NextResponse.json(
        { error: "Only IT Staff and Admin can assign tickets." },
        { status: 403 }
      );
    }
    if ((status || category || priority) && !staff && !isManager) {
      return NextResponse.json(
        { error: "Only IT Staff and Admin can update tickets." },
        { status: 403 }
      );
    }

    const state = readDb();
    const existing = state.tickets.find((t) => t.id === Number(id));
    if (!existing) {
      return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    }

    if (!Array.isArray(existing.comments)) existing.comments = [];
    if (existing.assigned_to === undefined) existing.assigned_to = null;

    if (note && entryKind === "comment" && isEmployee) {
      const ownerId = Number(actorId);
      if (!ownerId || existing.created_by !== ownerId) {
        return NextResponse.json(
          { error: "Employees can only comment on their own tickets." },
          { status: 403 }
        );
      }
    }

    if (isManager && nextStatus) {
      if (existing.status !== "Pending approval") {
        return NextResponse.json(
          { error: "Managers approve requests that are waiting on them." },
          { status: 403 }
        );
      }
      nextStatus = existing.approval_flow === "laptop" ? "Pending IT approval" : "Approved";
    }

    if (
      nextStatus === "Pending IT approval" &&
      existing.approval_flow !== "laptop"
    ) {
      return NextResponse.json(
        { error: "Only a new laptop request has a second approval step." },
        { status: 400 }
      );
    }

    if (
      actorRole === "IT Staff" &&
      existing.approval_flow === "laptop" &&
      existing.status === "Pending approval" &&
      nextStatus &&
      nextStatus !== existing.status
    ) {
      return NextResponse.json(
        { error: "A manager has to approve this laptop request first." },
        { status: 403 }
      );
    }

    if (
      nextStatus &&
      (existing.type === "Incident" || existing.type === "Problem") &&
      APPROVAL_STATUSES.includes(nextStatus)
    ) {
      return NextResponse.json(
        { error: "Incidents and problems skip approval and stay on the normal workflow." },
        { status: 400 }
      );
    }

    if (note.length > 500) {
      return NextResponse.json(
        {
          error:
            entryKind === "comment"
              ? "Comments must be 500 characters or fewer."
              : "Work notes must be 500 characters or fewer.",
        },
        { status: 400 }
      );
    }

    let nextAssignee: number | null | undefined;
    if (assigning) {
      if (assigned_to === null) {
        nextAssignee = null;
      } else {
        const assignee = state.users.find((u) => u.id === Number(assigned_to));
        if (!assignee || (assignee.role !== "IT Staff" && assignee.role !== "Admin")) {
          return NextResponse.json(
            { error: "Assign the ticket to an IT Staff or Admin user." },
            { status: 400 }
          );
        }
        nextAssignee = assignee.id;
      }
    }

    const actor = actorName?.trim() || actorRole || "IT Staff";
    const when = formatTimestamp();
    if (nextStatus && nextStatus !== existing.status) {
      const previous = existing.status;
      existing.status = nextStatus;
      existing.comments.push({
        author: "System",
        text: `${actor} changed status from ${previous} to ${nextStatus}.`,
        at: when,
        kind: "system",
      });
      const requester = existing.creator_name || "the requester";
      existing.comments.push({
        author: "System",
        text: `Notice sent to ${requester} about the status change.`,
        at: when,
        kind: "system",
      });
    }
    if (category) existing.category = category;
    if (priority && priority !== existing.priority) {
      existing.priority = priority;
      existing.due_at = computeDueAt(existing.created_at, priority);
    } else if (!existing.due_at) {
      existing.due_at = computeDueAt(existing.created_at, existing.priority);
    }
    if (nextAssignee !== undefined && nextAssignee !== existing.assigned_to) {
      const previousId = existing.assigned_to;
      existing.assigned_to = nextAssignee;
      const assigneeUser =
        nextAssignee == null
          ? undefined
          : state.users.find((user) => user.id === nextAssignee);
      const assigneeName = assigneeUser?.name || "Unassigned";
      existing.comments.push({
        author: "System",
        text:
          nextAssignee == null
            ? `${actor} cleared the assignee.`
            : `${actor} assigned the ticket to ${assigneeName}.`,
        at: when,
        kind: "system",
      });
      const previousUser = state.users.find((user) => user.id === previousId);
      const noticeTo =
        nextAssignee == null
          ? previousUser?.name || existing.creator_name || "the service desk"
          : assigneeName;
      existing.comments.push({
        author: "System",
        text: `Notice sent to ${noticeTo} about the assignment.`,
        at: when,
        kind: "system",
      });
    } else if (nextAssignee !== undefined) {
      existing.assigned_to = nextAssignee;
    }
    if (note) {
      existing.comments.push({
        author: actorName?.trim() || actorRole || "IT Staff",
        text: note,
        at: formatTimestamp(),
        kind: entryKind,
      });
    }

    const updated = writeDb(state);
    const enriched = updated.tickets.find((t) => t.id === Number(id));

    return NextResponse.json({ ticket: enriched });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update ticket";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
