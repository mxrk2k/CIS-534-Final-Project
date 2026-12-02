"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Ticket, TicketStatus, User, UserRole } from "@/lib/db";
import { slaState } from "@/lib/access";
import { relatedArticles } from "@/lib/knowledge";
import {
  commentVisibleToRole,
  formatTicketNumber,
  type CommentKind,
} from "@/lib/ticket-activity";

type ActivityKind = Extract<CommentKind, "work_note" | "comment">;

interface TicketDetailPanelProps {
  ticket: Ticket;
  currentRole: UserRole;
  currentUser?: User;
  canManageIT: boolean;
  assignableUsers: User[];
  statusOptions: TicketStatus[];
  pastDue: boolean;
  onOpenArticle?: (articleId: string) => void;
  onUpdateStatus: (status: TicketStatus) => void;
  onAssign: (userId: number | null) => void;
  onPost: (text: string, kind: ActivityKind) => Promise<void>;
}

function approvalLabel(ticket: Ticket): string | null {
  if (ticket.type !== "Service Request" && ticket.type !== "Change") return null;
  if (
    ticket.status === "Pending approval" ||
    ticket.status === "Pending IT approval"
  ) {
    return ticket.status;
  }
  return "Approved";
}

function entryLabel(kind: CommentKind): string {
  if (kind === "work_note") return "Work note";
  if (kind === "comment") return "Comment";
  return "System";
}

export default function TicketDetailPanel({
  ticket,
  currentRole,
  currentUser,
  canManageIT,
  assignableUsers,
  statusOptions,
  pastDue,
  onOpenArticle,
  onUpdateStatus,
  onAssign,
  onPost,
}: TicketDetailPanelProps) {
  const ownsTicket = currentUser?.id === ticket.created_by;
  const canPost = canManageIT || ownsTicket || currentRole === "Manager";
  const sla = slaState(ticket);
  const laptop = ticket.approval_flow === "laptop";
  const waitingOnManager =
    laptop && ticket.status === "Pending approval" && currentRole === "IT Staff";
  const showManagerApprove =
    ticket.status === "Pending approval" &&
    approvalLabel(ticket) != null &&
    (currentRole === "Manager" || currentRole === "Admin");
  const showItApprove =
    (ticket.status === "Pending IT approval" && canManageIT) ||
    (ticket.status === "Pending approval" &&
      !laptop &&
      currentRole === "IT Staff");
  const [kind, setKind] = useState<ActivityKind>(
    canManageIT ? "work_note" : "comment"
  );
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const streamRef = useRef<HTMLDivElement>(null);
  const number = formatTicketNumber(ticket);
  const approval = approvalLabel(ticket);
  const related = relatedArticles(ticket);

  useEffect(() => {
    if (!canManageIT) setKind("comment");
  }, [canManageIT]);

  const entries = (ticket.comments || [])
    .filter((entry) => commentVisibleToRole(entry, currentRole))
    .slice()
    .sort((a, b) => a.at.localeCompare(b.at) || a.text.localeCompare(b.text));

  useEffect(() => {
    const node = streamRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [entries.length, ticket.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || posting) return;
    const postingKind: ActivityKind = canManageIT ? kind : "comment";
    setPosting(true);
    try {
      await onPost(text, postingKind);
      setDraft("");
    } catch {
      // Parent surfaces the error. Keep the draft so it can be retried.
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col min-h-[70vh]">
      <div className="p-5 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold text-blue-700">
              {number}
            </p>
            <h2 className="text-lg font-semibold text-slate-900 mt-1">
              {ticket.title}
            </h2>
          </div>
          <span className="text-xs px-2 py-1 rounded bg-slate-100 text-slate-700 font-medium">
            {ticket.type}
          </span>
        </div>
        <p className="text-sm text-slate-700 leading-relaxed">
          {ticket.description}
        </p>
        {related.length > 0 && onOpenArticle && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2">
            <p className="text-xs font-semibold text-indigo-800">Related article</p>
            <div className="mt-1 flex flex-col items-start gap-1">
              {related.map((article) => (
                <button
                  key={article.id}
                  type="button"
                  onClick={() => onOpenArticle(article.id)}
                  className="text-sm font-semibold text-blue-700 hover:underline cursor-pointer"
                >
                  {article.title}
                </button>
              ))}
            </div>
          </div>
        )}
        {ticket.ai_explanation && (
          <p className="text-[11px] text-indigo-700 bg-indigo-50/80 border border-indigo-100 rounded px-2 py-1 inline-block">
            <Sparkles className="w-3 h-3 inline mr-1 text-indigo-600" />
            {ticket.ai_explanation}
          </p>
        )}
        <p className="text-[11px] text-slate-400">
          Requested by {ticket.creator_name || "Employee"} &bull;{" "}
          {ticket.created_at}
        </p>
      </div>

      <section className="p-5 border-b border-slate-200 bg-slate-50/80">
        <h3 className="text-sm font-semibold text-slate-900">
          Status, assignee, and approval
        </h3>
        <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-3">
          <Field label="Status">
            {canManageIT && !waitingOnManager ? (
              <select
                aria-label="Status"
                value={ticket.status}
                onChange={(event) =>
                  onUpdateStatus(event.target.value as TicketStatus)
                }
                className="w-full text-sm font-medium rounded-lg border border-slate-300 px-2.5 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-slate-800">
                {ticket.status}
                {waitingOnManager && (
                  <span className="block text-[11px] text-slate-500 mt-1">
                    A manager approves this first.
                  </span>
                )}
              </span>
            )}
          </Field>
          <Field label="Assignee">
            {canManageIT ? (
              <select
                aria-label="Assignee"
                value={ticket.assigned_to ?? ""}
                onChange={(event) =>
                  onAssign(
                    event.target.value ? Number(event.target.value) : null
                  )
                }
                className="w-full text-sm rounded-lg border border-slate-300 px-2.5 py-2 bg-white"
              >
                <option value="">Unassigned</option>
                {assignableUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} ({user.role})
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-sm text-slate-800">
                {ticket.assignee_name || "Unassigned"}
              </span>
            )}
          </Field>
          <Field label="Approval">
            {approval == null ? (
              <span className="text-sm text-slate-800">Not required</span>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                    approval === "Pending approval" || approval === "Pending IT approval"
                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                      : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  }`}
                >
                  {approval}
                </span>
                {showManagerApprove && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStatus(laptop ? "Pending IT approval" : "Approved")
                    }
                    className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                  >
                    {laptop ? "Approve as manager" : "Approve"}
                  </button>
                )}
                {showItApprove && (
                  <button
                    type="button"
                    onClick={() => onUpdateStatus("Approved")}
                    className="text-sm font-semibold px-3 py-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                  >
                    {ticket.status === "Pending IT approval" ? "Approve as IT" : "Approve"}
                  </button>
                )}
              </div>
            )}
          </Field>
          <Field label="Due time">
            <span className="text-sm text-slate-800">{ticket.due_at || "—"}</span>
            {sla && (
              <span
                className={`ml-2 text-[11px] font-semibold px-1.5 py-0.5 rounded border ${
                  sla === "Breached"
                    ? "bg-red-50 text-red-700 border-red-200"
                    : sla === "At risk"
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200"
                }`}
              >
                {sla}
              </span>
            )}
            {pastDue && (
              <span className="ml-2 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                Past due
              </span>
            )}
          </Field>
        </dl>
        <p className="text-[11px] text-slate-500 mt-3">
          {ticket.category} · {ticket.priority} priority · {ticket.type}
          {laptop ? " · New laptop: manager first, then IT." : ""}
        </p>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] flex-1">
        <div className="order-2 lg:order-1 p-5 lg:border-r border-slate-200 flex flex-col gap-3 min-w-0">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Activity</h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {canManageIT
              ? "Work notes are internal to IT Staff and Admin. Additional comments are also visible to the requester."
              : "Additional comments are visible to you and IT. Work notes are internal and hidden."}
          </p>
        </div>

        <div
          ref={streamRef}
          className="activity-stream min-h-[180px] max-h-[360px] overflow-y-auto rounded-lg border p-3 space-y-2"
        >
          {entries.length === 0 && (
            <p className="activity-system text-xs text-center py-8">
              {canPost
                ? "No notes on this ticket yet. Post one in the box on this page."
                : "No notes on this ticket yet."}
            </p>
          )}
          {entries.map((entry, index) => {
            if (entry.kind === "system") {
              return (
                <p
                  key={`${ticket.id}-system-${index}-${entry.at}`}
                  className="activity-system text-[11px] text-center py-1"
                >
                  <span className="activity-kicker-comment font-semibold uppercase tracking-wide">
                    System
                  </span>
                  {" · "}
                  {entry.text}
                  {" · "}
                  {entry.at}
                </p>
              );
            }
            const isWorkNote = entry.kind === "work_note";
            return (
              <article
                key={`${ticket.id}-${entry.kind}-${index}-${entry.at}`}
                className={`rounded-lg border px-3 py-2 ${
                  isWorkNote ? "activity-work-note" : "activity-comment"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`font-semibold uppercase tracking-wide ${
                      isWorkNote
                        ? "activity-kicker-note"
                        : "activity-kicker-comment"
                    }`}
                  >
                    {entryLabel(entry.kind)}
                  </span>
                  <span className="activity-author font-medium">
                    {entry.author}
                  </span>
                  <span className="activity-time">{entry.at}</span>
                </div>
                <p className="activity-body text-sm mt-1 whitespace-pre-wrap">
                  {entry.text}
                </p>
              </article>
            );
          })}
        </div>
        </div>

        <div className="order-1 lg:order-2 p-5 border-b lg:border-b-0 border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">Post activity</h3>
          {canPost ? (
            <form onSubmit={handleSubmit} className="space-y-2 pt-2">
              <div className="flex flex-wrap gap-2">
                {canManageIT && (
                  <button
                    type="button"
                    onClick={() => setKind("work_note")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      kind === "work_note"
                        ? "bg-amber-500 text-white border-amber-500"
                        : "bg-white text-slate-600 border-slate-300"
                    }`}
                  >
                    Work notes
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setKind("comment")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    !canManageIT || kind === "comment"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-600 border-slate-300"
                  }`}
                >
                  Additional comments
                </button>
              </div>
              <textarea
                rows={5}
                value={draft}
                maxLength={500}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={
                  kind === "work_note" && canManageIT
                    ? "Internal work note, visible to IT Staff and Admin only"
                    : "Comment visible to the requester and IT"
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] text-slate-400">
                  {kind === "work_note" && canManageIT
                    ? "Posts as a work note."
                    : "Posts as an additional comment."}
                </p>
                <button
                  type="submit"
                  disabled={posting || !draft.trim()}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-slate-900 text-white cursor-pointer disabled:opacity-50"
                >
                  {posting ? "Posting..." : "Post"}
                </button>
              </div>
            </form>
          ) : (
            <p className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg px-3 py-2 mt-2">
              Additional comments can be posted on tickets you submitted.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-slate-800">{children ?? value}</dd>
    </div>
  );
}
