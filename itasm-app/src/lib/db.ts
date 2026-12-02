import fs from "fs";
import path from "path";
import {
  normalizeComment,
  type TicketComment,
} from "@/lib/ticket-activity";

export type { CommentKind, TicketComment } from "@/lib/ticket-activity";
export {
  commentVisibleToRole,
  formatTicketNumber,
  isStaffRole,
  normalizeComment,
} from "@/lib/ticket-activity";

export type UserRole = "Admin" | "IT Staff" | "Manager" | "Employee";

export interface User {
  id: number;
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
}

export type AssetStatus = "Available" | "Assigned" | "Maintenance" | "Retired";

export interface Asset {
  id: number;
  asset_tag: string;
  name: string;
  category: string;
  status: AssetStatus;
  assigned_user_id: number | null;
  assigned_user_name?: string | null;
}

export interface License {
  id: number;
  software_name: string;
  vendor: string;
  total_seats: number;
  used_seats: number;
  expiration_date: string;
}

export type TicketType = "Incident" | "Service Request" | "Problem" | "Change";
export type TicketCategory = "Hardware" | "Software" | "Network" | "Access";
export type TicketPriority = "Low" | "Medium" | "High";
export type TicketStatus =
  | "Pending approval"
  | "Pending IT approval"
  | "Approved"
  | "Open"
  | "In Progress"
  | "Resolved"
  | "Closed";

export interface Ticket {
  id: number;
  type: TicketType;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  created_by: number;
  creator_name?: string;
  assigned_to: number | null;
  assignee_name?: string | null;
  due_at: string;
  /** Set on the New laptop catalog item. Manager approves, then IT. */
  approval_flow?: "laptop";
  comments: TicketComment[];
  ai_explanation?: string;
  created_at: string;
}

export function formatTimestamp(date: Date = new Date()): string {
  return date.toISOString().replace("T", " ").slice(0, 19);
}

/** Hours before the moment Reset Demo Data runs, so the queue is not stuck in October. */
function hoursAgo(hours: number): string {
  return formatTimestamp(new Date(Date.now() - hours * 60 * 60 * 1000));
}

function daysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Stored timestamps are UTC wall-clock strings: "YYYY-MM-DD HH:mm:ss". */
export function parseTimestamp(value: string): Date {
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized)
    ? normalized
    : `${normalized}Z`;
  const parsed = new Date(withZone);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

/** High = 4 hours, Medium = 24 hours, Low = 72 hours from creation. */
export function computeDueAt(createdAt: string, priority: TicketPriority): string {
  const due = parseTimestamp(createdAt);
  const hours = priority === "High" ? 4 : priority === "Medium" ? 24 : 72;
  due.setTime(due.getTime() + hours * 60 * 60 * 1000);
  return formatTimestamp(due);
}

export function initialStatusForType(type: TicketType): TicketStatus {
  return type === "Service Request" || type === "Change"
    ? "Pending approval"
    : "Open";
}

export interface KnowledgeEditRequest {
  id: number;
  articleId: string;
  userId: number;
  userName: string;
  status: "Pending" | "Approved";
  requestedAt: string;
}

export interface KnowledgeRevision {
  articleId: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface DatabaseState {
  users: User[];
  assets: Asset[];
  licenses: License[];
  tickets: Ticket[];
  knowledgeRequests: KnowledgeEditRequest[];
  knowledgeRevisions: KnowledgeRevision[];
}

export function getInitialSeedData(): DatabaseState {
  const users: User[] = [
    {
      id: 1,
      name: "Mark D Souza",
      email: "mark@company.com",
      password: "admin123",
      role: "Admin",
      department: "IT Administration",
    },
    {
      id: 2,
      name: "Alex Rivera",
      email: "it@company.com",
      password: "staff123",
      role: "IT Staff",
      department: "IT Operations",
    },
    {
      id: 3,
      name: "Jordan Taylor",
      email: "employee@company.com",
      password: "emp123",
      role: "Employee",
      department: "Product Design",
    },
    {
      id: 4,
      name: "Priya Patel",
      email: "priya@company.com",
      password: "priya123",
      role: "Employee",
      department: "Finance",
    },
    {
      id: 5,
      name: "Marcus Vance",
      email: "marcus@company.com",
      password: "marcus123",
      role: "Employee",
      department: "Engineering",
    },
    {
      id: 6,
      name: "Maya Chen",
      email: "maya@company.com",
      password: "manager123",
      role: "Manager",
      department: "Operations",
    },
  ];

  const assets: Asset[] = [
    {
      id: 1,
      asset_tag: "AST-1001",
      name: 'MacBook Pro 16" (M3 Max)',
      category: "Laptop",
      status: "Assigned",
      assigned_user_id: 3,
    },
    {
      id: 2,
      asset_tag: "AST-1002",
      name: "Dell Latitude 5540",
      category: "Laptop",
      status: "Assigned",
      assigned_user_id: 4,
    },
    {
      id: 3,
      asset_tag: "AST-1003",
      name: "ThinkPad X1 Carbon Gen 11",
      category: "Laptop",
      status: "Available",
      assigned_user_id: null,
    },
    {
      id: 4,
      asset_tag: "AST-1004",
      name: "Cisco Catalyst 9200 Switch",
      category: "Networking",
      status: "Assigned",
      assigned_user_id: 2,
    },
    {
      id: 5,
      asset_tag: "AST-1005",
      name: 'Dell UltraSharp 27" 4K Monitor',
      category: "Monitor",
      status: "Assigned",
      assigned_user_id: 3,
    },
    {
      id: 6,
      asset_tag: "AST-1006",
      name: "HP LaserJet Pro M404n",
      category: "Printer",
      status: "Maintenance",
      assigned_user_id: null,
    },
    {
      id: 7,
      asset_tag: "AST-1007",
      name: "Apple iPad Air (5th Gen)",
      category: "Tablet",
      status: "Available",
      assigned_user_id: null,
    },
    {
      id: 8,
      asset_tag: "AST-1008",
      name: 'MacBook Pro 15" (2018 Intel)',
      category: "Laptop",
      status: "Retired",
      assigned_user_id: null,
    },
  ];

  const licenses: License[] = [
    {
      id: 1,
      software_name: "Microsoft 365 E3",
      vendor: "Microsoft",
      total_seats: 50,
      used_seats: 44,
      expiration_date: daysFromNow(210),
    },
    {
      id: 2,
      software_name: "Slack Enterprise Grid",
      vendor: "Salesforce / Slack",
      total_seats: 50,
      used_seats: 48,
      expiration_date: daysFromNow(104),
    },
    {
      id: 3,
      software_name: "Adobe Creative Cloud",
      vendor: "Adobe",
      total_seats: 15,
      used_seats: 12,
      expiration_date: daysFromNow(50),
    },
    {
      id: 4,
      software_name: "JetBrains All Products Pack",
      vendor: "JetBrains",
      total_seats: 20,
      used_seats: 14,
      expiration_date: daysFromNow(252),
    },
    {
      id: 5,
      software_name: "Zoom Pro Business",
      vendor: "Zoom Video",
      total_seats: 40,
      used_seats: 31,
      expiration_date: daysFromNow(151),
    },
    {
      id: 6,
      software_name: "Figma Organization",
      vendor: "Figma",
      total_seats: 15,
      used_seats: 15,
      expiration_date: daysFromNow(14),
    },
  ];

  const wifiAt = hoursAgo(6);
  const adobeAt = hoursAgo(8);
  const printerAt = hoursAgo(30);
  const vpnAt = hoursAgo(1);
  const dockAt = hoursAgo(96);
  const erpAt = hoursAgo(140);
  const zoomAt = hoursAgo(280);

  const tickets: Ticket[] = [
    {
      id: 1,
      type: "Incident",
      title: "Cannot connect to 5GHz Office WiFi on 3rd floor",
      description:
        "My laptop drops the Corp-Secure-5G WiFi connection every 10 minutes near conference room B.",
      category: "Network",
      priority: "High",
      status: "Open",
      created_by: 3,
      assigned_to: 2,
      due_at: computeDueAt(wifiAt, "High"),
      comments: [
        {
          author: "System",
          text: "Mark D Souza assigned the ticket to Alex Rivera.",
          at: hoursAgo(5.5),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Alex Rivera about the assignment.",
          at: hoursAgo(5.5),
          kind: "system",
        },
        {
          author: "Alex Rivera",
          text: "Checked the 3rd-floor access point. Signal drops near conference room B; scheduling a radio survey.",
          at: hoursAgo(5),
          kind: "work_note",
        },
        {
          author: "Jordan Taylor",
          text: "Still dropping every few minutes near conference room B. Happy to join a call if you need a live test.",
          at: hoursAgo(4),
          kind: "comment",
        },
      ],
      ai_explanation:
        "Detected network keywords ('WiFi', 'connect', 'drops'); marked High priority due to connectivity interruption.",
      created_at: wifiAt,
    },
    {
      id: 2,
      type: "Service Request",
      title: "Request Adobe Creative Cloud license seat for Q4 campaign",
      description:
        "Need access to Photoshop and Illustrator for upcoming product launch graphics.",
      category: "Software",
      priority: "Medium",
      status: "In Progress",
      created_by: 3,
      assigned_to: 2,
      due_at: computeDueAt(adobeAt, "Medium"),
      comments: [
        {
          author: "System",
          text: "Jordan Taylor submitted this request. Status set to Pending approval.",
          at: hoursAgo(8),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to the manager about the approval.",
          at: hoursAgo(8),
          kind: "system",
        },
        {
          author: "System",
          text: "Maya Chen changed status from Pending approval to Approved.",
          at: hoursAgo(7.5),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Jordan Taylor about the status change.",
          at: hoursAgo(7.5),
          kind: "system",
        },
        {
          author: "System",
          text: "Mark D Souza assigned the ticket to Alex Rivera.",
          at: hoursAgo(7.2),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Alex Rivera about the assignment.",
          at: hoursAgo(7.2),
          kind: "system",
        },
        {
          author: "System",
          text: "Alex Rivera changed status from Approved to In Progress.",
          at: hoursAgo(7),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Jordan Taylor about the status change.",
          at: hoursAgo(7),
          kind: "system",
        },
      ],
      ai_explanation:
        "Detected software licensing request ('Adobe', 'license', 'Photoshop'); standard Medium priority.",
      created_at: adobeAt,
    },
    {
      id: 3,
      type: "Incident",
      title: "HP LaserJet Pro printer on 2nd floor jamming paper",
      description:
        "Printer AST-1006 shows error code Er-04 and jams whenever printing double-sided PDFs.",
      category: "Hardware",
      priority: "Medium",
      status: "In Progress",
      created_by: 4,
      assigned_to: 1,
      due_at: computeDueAt(printerAt, "Medium"),
      comments: [
        {
          author: "System",
          text: "Alex Rivera assigned the ticket to Mark D Souza.",
          at: hoursAgo(28),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Mark D Souza about the assignment.",
          at: hoursAgo(28),
          kind: "system",
        },
        {
          author: "Mark D Souza",
          text: "Cleared the paper jam and ordered a replacement roller for AST-1006.",
          at: hoursAgo(20),
          kind: "work_note",
        },
      ],
      ai_explanation:
        "Matched physical device keywords ('printer', 'LaserJet', 'jamming'); categorized under Hardware.",
      created_at: printerAt,
    },
    {
      id: 4,
      type: "Service Request",
      title: "VPN & GitHub Organization access for new engineering hire",
      description:
        "Please grant SSO access and VPN permissions for Marcus Vance starting this week.",
      category: "Access",
      priority: "High",
      status: "Pending approval",
      created_by: 5,
      assigned_to: null,
      due_at: computeDueAt(vpnAt, "High"),
      comments: [
        {
          author: "System",
          text: "Marcus Vance submitted this request. Status set to Pending approval.",
          at: vpnAt,
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to the manager about the approval.",
          at: vpnAt,
          kind: "system",
        },
      ],
      ai_explanation:
        "Identified account/permission terms ('VPN', 'access', 'SSO', 'permissions'); prioritized High for onboarding.",
      created_at: vpnAt,
    },
    {
      id: 5,
      type: "Incident",
      title: "MacBook Pro USB-C port not charging with dock cable",
      description:
        "Left Thunderbolt port stopped supplying power from the Dell 4K monitor dock.",
      category: "Hardware",
      priority: "Medium",
      status: "Resolved",
      created_by: 3,
      assigned_to: null,
      due_at: computeDueAt(dockAt, "Medium"),
      comments: [],
      ai_explanation:
        "Matched hardware terms ('MacBook', 'USB-C', 'charging', 'dock'); classified as Hardware.",
      created_at: dockAt,
    },
    {
      id: 6,
      type: "Service Request",
      title: "Password reset for Finance ERP reporting portal",
      description:
        "Locked out of the quarterly reporting portal after 3 MFA retries; need account unlock.",
      category: "Access",
      priority: "High",
      status: "Resolved",
      created_by: 4,
      assigned_to: null,
      due_at: computeDueAt(erpAt, "High"),
      comments: [
        {
          author: "System",
          text: "Alex Rivera changed status from Pending approval to Approved.",
          at: hoursAgo(139),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Priya Patel about the status change.",
          at: hoursAgo(139),
          kind: "system",
        },
        {
          author: "System",
          text: "Alex Rivera changed status from Approved to Resolved.",
          at: hoursAgo(138),
          kind: "system",
        },
        {
          author: "System",
          text: "Notice sent to Priya Patel about the status change.",
          at: hoursAgo(138),
          kind: "system",
        },
      ],
      ai_explanation:
        "Detected authentication keywords ('Password reset', 'Locked out', 'MFA', 'unlock'); categorized as Access.",
      created_at: erpAt,
    },
    {
      id: 7,
      type: "Service Request",
      title: "Upgrade Zoom client to latest version on Windows laptops",
      description:
        "Routine request to push Zoom 6.2 update for screen-sharing annotation support.",
      category: "Software",
      priority: "Low",
      status: "Closed",
      created_by: 2,
      assigned_to: null,
      due_at: computeDueAt(zoomAt, "Low"),
      comments: [],
      ai_explanation:
        "Matched application update keywords ('Upgrade', 'Zoom client', 'version'); routine Low priority.",
      created_at: zoomAt,
    },
  ];

  return {
    users,
    assets,
    licenses,
    tickets,
    knowledgeRequests: [],
    knowledgeRevisions: [],
  };
}

function getStorageFilePath(): string {
  if (process.env.VERCEL) {
    return "/tmp/itasm.json";
  }
  const localDataDir = path.join(process.cwd(), "data");
  try {
    if (!fs.existsSync(localDataDir)) {
      fs.mkdirSync(localDataDir, { recursive: true });
    }
    fs.accessSync(localDataDir, fs.constants.W_OK);
    return path.join(localDataDir, "itasm.json");
  } catch {
    return "/tmp/itasm.json";
  }
}

function enrichState(state: DatabaseState): DatabaseState {
  const userMap = new Map<number, string>();
  for (const u of state.users) {
    userMap.set(u.id, u.name);
  }

  const assets = state.assets.map((a) => ({
    ...a,
    assigned_user_name: a.assigned_user_id
      ? userMap.get(a.assigned_user_id) || null
      : null,
  }));

  const tickets = [...state.tickets]
    .map((t) => {
      const assignedTo =
        t.assigned_to === undefined || t.assigned_to === null
          ? null
          : Number(t.assigned_to);
      return {
        ...t,
        comments: (Array.isArray(t.comments) ? t.comments : []).map((comment) =>
          normalizeComment(comment)
        ),
        assigned_to: assignedTo,
        assignee_name: assignedTo ? userMap.get(assignedTo) || null : null,
        due_at: t.due_at || computeDueAt(t.created_at, t.priority),
        creator_name: userMap.get(t.created_by) || "Employee",
      };
    })
    .sort((a, b) => b.id - a.id);

  return {
    users: state.users,
    assets,
    licenses: state.licenses,
    tickets,
    knowledgeRequests: Array.isArray(state.knowledgeRequests)
      ? state.knowledgeRequests
      : [],
    knowledgeRevisions: Array.isArray(state.knowledgeRevisions)
      ? state.knowledgeRevisions
      : [],
  };
}

function ensureManager(state: DatabaseState): boolean {
  if (state.users.some((user) => user.email.toLowerCase() === "maya@company.com")) {
    return false;
  }
  const id = state.users.some((user) => user.id === 6)
    ? state.users.reduce((max, user) => Math.max(max, user.id), 0) + 1
    : 6;
  state.users.push({
    id,
    name: "Maya Chen",
    email: "maya@company.com",
    password: "manager123",
    role: "Manager",
    department: "Operations",
  });
  return true;
}

function stampEscalations(state: DatabaseState): boolean {
  let changed = false;
  const now = formatTimestamp();
  for (const ticket of state.tickets) {
    if (ticket.status === "Resolved" || ticket.status === "Closed" || !ticket.due_at) {
      continue;
    }
    if (Date.now() <= parseTimestamp(ticket.due_at).getTime()) continue;
    const comments = Array.isArray(ticket.comments) ? ticket.comments : [];
    if (comments.some((comment) => (comment.text || "").startsWith("Escalation:"))) {
      continue;
    }
    const who = ticket.assignee_name || ticket.creator_name || "the service desk";
    comments.push({
      author: "System",
      text: `Escalation: this ticket is past due. Notice sent to ${who}.`,
      at: now,
      kind: "system",
    });
    ticket.comments = comments;
    changed = true;
  }
  return changed;
}

function loadStoredState(): { state: DatabaseState; fromFile: boolean } {
  const filePath = getStorageFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf-8");
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && parsed.users.length > 0) {
        return { state: parsed, fromFile: true };
      }
    }
  } catch {
    // Re-seed if corrupted
  }
  return { state: getInitialSeedData(), fromFile: false };
}

export function readDb(): DatabaseState {
  const loaded = loadStoredState();
  const managerAdded = ensureManager(loaded.state);
  const enriched = enrichState(loaded.state);
  const escalated = stampEscalations(enriched);
  if (!loaded.fromFile || managerAdded || escalated) {
    return writeDb(enriched);
  }
  return enriched;
}

export function writeDb(state: DatabaseState): DatabaseState {
  const cleanState: DatabaseState = {
    users: state.users,
    assets: state.assets.map(({ assigned_user_name, ...rest }) => {
      void assigned_user_name;
      return rest;
    }),
    licenses: state.licenses,
    knowledgeRequests: Array.isArray(state.knowledgeRequests)
      ? state.knowledgeRequests
      : [],
    knowledgeRevisions: Array.isArray(state.knowledgeRevisions)
      ? state.knowledgeRevisions
      : [],
    tickets: state.tickets.map(({ creator_name, assignee_name, ...rest }) => {
      void creator_name;
      void assignee_name;
      const assignedTo =
        rest.assigned_to === undefined || rest.assigned_to === null
          ? null
          : Number(rest.assigned_to);
      return {
        ...rest,
        assigned_to: assignedTo,
        due_at: rest.due_at || computeDueAt(rest.created_at, rest.priority),
        comments: (Array.isArray(rest.comments) ? rest.comments : []).map(
          (comment) => normalizeComment(comment)
        ),
      };
    }),
  };

  const filePath = getStorageFilePath();
  try {
    fs.writeFileSync(filePath, JSON.stringify(cleanState, null, 2), "utf-8");
  } catch {
    // Fallback to /tmp if primary path became unwritable
    fs.writeFileSync("/tmp/itasm.json", JSON.stringify(cleanState, null, 2), "utf-8");
  }

  return enrichState(cleanState);
}

export function resetAndSeedDb(): DatabaseState {
  const seed = getInitialSeedData();
  return writeDb(seed);
}

export function deleteUser(id: string | number): {
  deleted: User | null;
  state: DatabaseState;
} {
  const numericId = Number(id);
  const state = readDb();
  const target = state.users.find((u) => u.id === numericId) || null;
  if (!target) {
    return { deleted: null, state };
  }

  state.users = state.users.filter((u) => u.id !== numericId);
  state.assets = state.assets.map((asset) => {
    if (asset.assigned_user_id === numericId) {
      return {
        ...asset,
        assigned_user_id: null,
        status: asset.status === "Assigned" ? "Available" : asset.status,
      };
    }
    return asset;
  });

  const updated = writeDb(state);
  return { deleted: target, state: updated };
}

