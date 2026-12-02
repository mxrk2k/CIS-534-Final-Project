export type CommentKind = "work_note" | "comment" | "system";

export interface TicketComment {
  author: string;
  text: string;
  at: string;
  kind: CommentKind;
}

export function isStaffRole(role: string | undefined): boolean {
  return role === "Admin" || role === "IT Staff";
}

/** INC-, REQ-, PRB-, and CHG- numbers use 1000 + id. */
export function formatTicketNumber(ticket: {
  id: number;
  type: string;
}): string {
  const prefix =
    ticket.type === "Service Request"
      ? "REQ"
      : ticket.type === "Problem"
        ? "PRB"
        : ticket.type === "Change"
          ? "CHG"
          : "INC";
  return `${prefix}-${1000 + ticket.id}`;
}

export function normalizeComment(comment: {
  author?: string;
  text?: string;
  at?: string;
  kind?: string;
}): TicketComment {
  const author = comment.author?.trim() || "System";
  const text = comment.text || "";
  const at = comment.at || "";
  if (
    comment.kind === "work_note" ||
    comment.kind === "comment" ||
    comment.kind === "system"
  ) {
    return { author, text, at, kind: comment.kind };
  }
  const kind: CommentKind =
    author === "System" || text.startsWith("Status changed to ")
      ? "system"
      : "work_note";
  return { author, text, at, kind };
}

/** Work notes stay internal to IT Staff and Admin. */
export function commentVisibleToRole(
  comment: TicketComment,
  role: string
): boolean {
  if (comment.kind === "work_note") return isStaffRole(role);
  return true;
}
