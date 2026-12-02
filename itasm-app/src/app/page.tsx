"use client";

import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  Home,
  LayoutDashboard,
  Ticket as TicketIcon,
  Monitor,
  KeyRound,
  Users as UsersIcon,
  Sparkles,
  RotateCcw,
  Plus,
  Search,
  ShieldCheck,
  Wrench,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Clock,
  Minus,
  LogOut,
  LogIn,
  Trash2,
  Sun,
  Moon,
  X,
  BookOpen,
  Bell,
  BarChart3,
  Download,
} from "lucide-react";
import HomeWalkthrough3D from "@/components/HomeWalkthrough3D";
import TicketDetailPanel from "@/components/TicketDetailPanel";
import type {
  User,
  UserRole,
  AssetStatus,
  TicketType,
  TicketCategory,
  TicketPriority,
  TicketStatus,
  DatabaseState,
} from "@/lib/db";
import { formatTicketNumber } from "@/lib/ticket-activity";
import {
  notificationsForUser,
  slaState,
  ticketVisibleToUser,
  type SlaState,
} from "@/lib/access";
import { KNOWLEDGE_ARTICLES } from "@/lib/knowledge";

type TabKey =
  | "home"
  | "dashboard"
  | "tickets"
  | "new-ticket"
  | "knowledge"
  | "assets"
  | "licenses"
  | "users"
  | "reports";

type ActiveTab = TabKey | `ticket-${number}`;

function ticketPane(id: number): `ticket-${number}` {
  return `ticket-${id}` as `ticket-${number}`;
}

const SESSION_STORAGE_KEY = "itasm-session";

const TAB_KEYS: readonly TabKey[] = [
  "home",
  "dashboard",
  "tickets",
  "new-ticket",
  "knowledge",
  "assets",
  "licenses",
  "users",
  "reports",
];

type PersistedSession = {
  userId: number;
  activeTab: ActiveTab;
  openTicketIds: number[];
};

function isTabKey(value: string): value is TabKey {
  return (TAB_KEYS as readonly string[]).includes(value);
}

function readPersistedSession(): PersistedSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    const userId = Number(record.userId);
    if (!Number.isInteger(userId)) return null;
    const openTicketIds = Array.isArray(record.openTicketIds)
      ? record.openTicketIds
          .map((id) => Number(id))
          .filter((id) => Number.isInteger(id))
      : [];
    const activeTab =
      typeof record.activeTab === "string" ? record.activeTab : "tickets";
    return { userId, activeTab: activeTab as ActiveTab, openTicketIds };
  } catch {
    return null;
  }
}

function writePersistedSession(session: PersistedSession | null) {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        userId: session.userId,
        activeTab: session.activeTab,
        openTicketIds: session.openTicketIds,
      })
    );
  } catch {
    // ignore storage errors
  }
}

function restoreNavigation(
  savedTab: string,
  savedOpenIds: number[],
  tickets: { id: number }[]
): { activeTab: ActiveTab; openTicketIds: number[] } {
  const known = new Set(tickets.map((ticket) => ticket.id));
  const openTicketIds = savedOpenIds.filter((id) => known.has(id));
  if (savedTab.startsWith("ticket-")) {
    const id = Number(savedTab.slice("ticket-".length));
    if (Number.isInteger(id) && known.has(id)) {
      if (!openTicketIds.includes(id)) openTicketIds.push(id);
      return { activeTab: ticketPane(id), openTicketIds };
    }
    return { activeTab: "tickets", openTicketIds };
  }
  if (isTabKey(savedTab)) {
    return { activeTab: savedTab, openTicketIds };
  }
  return { activeTab: "tickets", openTicketIds };
}

const ROLE_DEFAULT_USER_ID: Record<UserRole, number> = {
  Admin: 1,
  "IT Staff": 2,
  Manager: 6,
  Employee: 3,
};

const CATALOG_SHORTCUTS: {
  id: string;
  label: string;
  type: TicketType;
  category: TicketCategory;
  priority: TicketPriority;
  approvalFlow?: "laptop";
}[] = [
  {
    id: "laptop",
    label: "New laptop",
    type: "Service Request",
    category: "Hardware",
    priority: "Medium",
    approvalFlow: "laptop",
  },
  {
    id: "vpn",
    label: "VPN access",
    type: "Service Request",
    category: "Access",
    priority: "High",
  },
  {
    id: "software",
    label: "Software install",
    type: "Service Request",
    category: "Software",
    priority: "Low",
  },
];

const WORKFLOW_STATUSES: TicketStatus[] = [
  "Pending approval",
  "Pending IT approval",
  "Approved",
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
];

function statusesForTicket(ticket: {
  type: TicketType;
  approval_flow?: "laptop";
}): TicketStatus[] {
  if (ticket.type === "Incident" || ticket.type === "Problem") {
    return ["Open", "In Progress", "Resolved", "Closed"];
  }
  const list: TicketStatus[] = [
    "Pending approval",
    "Approved",
    "Open",
    "In Progress",
    "Resolved",
    "Closed",
  ];
  if (ticket.approval_flow === "laptop") {
    list.splice(1, 0, "Pending IT approval");
  }
  return list;
}

function downloadStatusCsv(rows: { status: string }[]) {
  const lines = ["Status,Count"];
  for (const status of WORKFLOW_STATUSES) {
    const count = rows.filter((row) => row.status === status).length;
    lines.push(`${status},${count}`);
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "tickets-by-status.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function licenseAlert(
  licenses: {
    software_name: string;
    total_seats: number;
    used_seats: number;
    expiration_date: string;
  }[]
): string | null {
  let best: { text: string; rank: number } | null = null;
  for (const license of licenses) {
    const exp = new Date(`${license.expiration_date}T00:00:00Z`).getTime();
    const days = Math.ceil((exp - Date.now()) / (24 * 60 * 60 * 1000));
    const full =
      license.total_seats > 0 && license.used_seats >= license.total_seats;
    const soon = days >= 0 && days <= 30;
    if (!full && !soon) continue;
    const dayLabel = `${days} day${days === 1 ? "" : "s"}`;
    const text =
      full && soon
        ? `${license.software_name} is full and expires in ${dayLabel}.`
        : full
          ? `${license.software_name} is full.`
          : `${license.software_name} expires in ${dayLabel}.`;
    const rank = soon ? days : 1000;
    if (!best || rank < best.rank) best = { text, rank };
  }
  return best?.text ?? null;
}

function slaBadgeClass(state: SlaState): string {
  if (state === "Breached") return "bg-red-50 text-red-700 border-red-200";
  if (state === "At risk") return "bg-amber-50 text-amber-800 border-amber-200";
  return "bg-emerald-50 text-emerald-800 border-emerald-200";
}

function ticketIsPastDue(status: TicketStatus, dueAt?: string): boolean {
  if (!dueAt || status === "Resolved" || status === "Closed") return false;
  const normalized = dueAt.includes("T") ? dueAt : dueAt.replace(" ", "T");
  const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(normalized)
    ? normalized
    : `${normalized}Z`;
  const due = new Date(withZone);
  return !Number.isNaN(due.getTime()) && Date.now() > due.getTime();
}

function EmptyNotice({
  sentence,
  actionLabel,
  onAction,
}: {
  sentence: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center">
      <p className="text-sm text-slate-700">{sentence}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
      >
        {actionLabel}
      </button>
    </div>
  );
}

const DEMO_ACCOUNTS: {
  role: UserRole;
  name: string;
  email: string;
  desc: string;
}[] = [
  {
    role: "Admin",
    name: "Mark D Souza",
    email: "mark@company.com",
    desc: "Full access: Dashboard, Tickets, Assets, Licenses & User Roles",
  },
  {
    role: "IT Staff",
    name: "Alex Rivera",
    email: "it@company.com",
    desc: "Work ticket queue, review AI tags, manage hardware & licenses",
  },
  {
    role: "Employee",
    name: "Jordan Taylor",
    email: "employee@company.com",
    desc: "Submit incidents/requests with AI helper & view assigned equipment",
  },
  {
    role: "Manager",
    name: "Maya Chen",
    email: "maya@company.com",
    desc: "Approve requests that are waiting. New laptop then goes to IT.",
  },
];

export default function HomePage() {
  const [data, setData] = useState<DatabaseState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [openTicketIds, setOpenTicketIds] = useState<number[]>([]);
  const [currentRole, setCurrentRole] = useState<UserRole>("Admin");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [bannerMessage, setBannerMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Ticket form state
  const [ticketType, setTicketType] = useState<TicketType>("Incident");
  const [ticketTitle, setTicketTitle] = useState("");
  const [ticketDesc, setTicketDesc] = useState("");
  const [ticketCategory, setTicketCategory] =
    useState<TicketCategory>("Hardware");
  const [ticketPriority, setTicketPriority] =
    useState<TicketPriority>("Medium");
  const [aiRationale, setAiRationale] = useState("");
  const [aiSource, setAiSource] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [ticketFilterStatus, setTicketFilterStatus] = useState<string>("All");
  const [ticketFilterCategory, setTicketFilterCategory] =
    useState<string>("All");
  const [ticketSearch, setTicketSearch] = useState("");
  const [activeCatalog, setActiveCatalog] = useState("");

  // Asset form & filter state
  const [assetSearch, setAssetSearch] = useState("");
  const [assetStatusFilter, setAssetStatusFilter] = useState<string>("All");
  const [assetMineOnly, setAssetMineOnly] = useState(false);
  const [newAssetTag, setNewAssetTag] = useState("");
  const [newAssetName, setNewAssetName] = useState("");
  const [newAssetCategory, setNewAssetCategory] = useState("Laptop");
  const [newAssetAssignedUser, setNewAssetAssignedUser] = useState<string>("");

  // License form state
  const [newSoftwareName, setNewSoftwareName] = useState("");
  const [newVendor, setNewVendor] = useState("");
  const [newTotalSeats, setNewTotalSeats] = useState("25");
  const [newUsedSeats, setNewUsedSeats] = useState("5");
  const [newExpiration, setNewExpiration] = useState("2027-12-31");

  // User form state
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("Employee");
  const [newUserDept, setNewUserDept] = useState("");
  const [globalQuery, setGlobalQuery] = useState("");
  const [listFocus, setListFocus] = useState<{
    kind: "asset" | "license" | "user";
    id: string;
  } | null>(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [readNoteIds, setReadNoteIds] = useState<string[]>([]);
  const [knowledgeQuery, setKnowledgeQuery] = useState("");
  const [openKnowledgeId, setOpenKnowledgeId] = useState<string | null>(null);
  const [knowledgeTitle, setKnowledgeTitle] = useState("");
  const [knowledgeBody, setKnowledgeBody] = useState("");
  const actorRef = useRef<{ id: number; role: UserRole } | null>(null);
  const stateRequest = useRef(0);

  const notify = (text: string, type: "success" | "error" = "success") => {
    setBannerMessage({ text, type });
    setTimeout(() => {
      setBannerMessage((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const fetchState = async () => {
    const requestId = ++stateRequest.current;
    try {
      const actor = actorRef.current;
      const query = actor ? `?actorId=${actor.id}` : "";
      const res = await fetch(`/api/state${query}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load application state");
      const json: DatabaseState = await res.json();
      if (requestId !== stateRequest.current) return;
      setData(json);
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : "Error loading state",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const requestId = ++stateRequest.current;
    let active = true;
    fetch("/api/state", { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load application state");
        return res.json();
      })
      .then((json: DatabaseState) => {
        if (active && requestId === stateRequest.current) setData(json);
      })
      .catch((err: unknown) => {
        if (active) {
          notify(
            err instanceof Error ? err.message : "Error loading state",
            "error"
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!data || sessionReady) return;
    const saved = readPersistedSession();
    const user = saved
      ? data.users.find((candidate) => candidate.id === saved.userId)
      : undefined;
    if (saved && user) {
      const storedTickets = data.tickets;
      const visible =
        user.role === "Admin"
          ? storedTickets
          : storedTickets.filter((ticket) => ticketVisibleToUser(ticket, user));
      const navigation = restoreNavigation(
        saved.activeTab,
        saved.openTicketIds,
        visible
      );
      setCurrentRole(user.role);
      setSelectedUserId(user.id);
      setOpenTicketIds(navigation.openTicketIds);
      setActiveTab(navigation.activeTab);
      setIsSignedIn(true);
    }
    setSessionReady(true);
  }, [data, sessionReady]);

  useEffect(() => {
    if (!sessionReady) return;
    if (!isSignedIn && activeTab !== "home") {
      setActiveTab("home");
    }
  }, [sessionReady, isSignedIn, activeTab]);

  useEffect(() => {
    if (!data) return;
    setOpenTicketIds((prev) => {
      const next = prev.filter((id) => data.tickets.some((t) => t.id === id));
      return next.length === prev.length ? prev : next;
    });
  }, [data]);

  useEffect(() => {
    if (!data || !String(activeTab).startsWith("ticket-")) return;
    const id = Number(String(activeTab).slice("ticket-".length));
    if (!data.tickets.some((t) => t.id === id)) {
      setActiveTab("tickets");
    }
  }, [data, activeTab]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("itasm-theme");
      if (savedTheme === "dark") {
        setDarkMode(true);
        document.documentElement.classList.add("dark", "dark-theme");
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("itasm-theme", next ? "dark" : "light");
      } catch {
        // ignore storage errors
      }
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next);
        document.documentElement.classList.toggle("dark-theme", next);
      }
      return next;
    });
  };

  const currentUser: User | undefined = useMemo(() => {
    if (!data || !isSignedIn) return undefined;
    if (selectedUserId) {
      const explicit = data.users.find((u) => u.id === selectedUserId);
      if (explicit && explicit.role === currentRole) {
        return explicit;
      }
    }
    const preferredId = ROLE_DEFAULT_USER_ID[currentRole];
    return (
      data.users.find((u) => u.id === preferredId) ||
      data.users.find((u) => u.role === currentRole) ||
      data.users[0]
    );
  }, [data, currentRole, selectedUserId, isSignedIn]);

  useEffect(() => {
    if (!sessionReady) return;
    if (!isSignedIn) {
      writePersistedSession(null);
      return;
    }
    if (!currentUser) return;
    writePersistedSession({
      userId: currentUser.id,
      activeTab,
      openTicketIds,
    });
  }, [sessionReady, isSignedIn, currentUser, activeTab, openTicketIds]);

  useEffect(() => {
    if (!listFocus) return;
    const node = document.getElementById(
      `search-${listFocus.kind}-${listFocus.id}`
    );
    node?.scrollIntoView({ block: "center" });
  }, [listFocus, activeTab]);

  const visibleTickets = useMemo(() => {
    if (!data) return [];
    const all = data.tickets;
    if (!isSignedIn || !currentUser || currentUser.role === "Admin") return all;
    return all.filter((ticket) => ticketVisibleToUser(ticket, currentUser));
  }, [data, isSignedIn, currentUser]);

  actorRef.current =
    isSignedIn && currentUser && currentUser.role !== "Admin"
      ? { id: currentUser.id, role: currentUser.role }
      : null;

  const deskNotes = useMemo(() => {
    if (!currentUser) return [];
    return notificationsForUser(currentUser, visibleTickets);
  }, [currentUser, visibleTickets]);

  useEffect(() => {
    if (!sessionReady) return;
    fetchState();
    // Refetch when the signed-in person changes so a filtered payload does not stick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionReady, isSignedIn, currentRole, selectedUserId]);

  useEffect(() => {
    if (!currentUser) {
      setReadNoteIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`itasm-read-notes-${currentUser.id}`);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      setReadNoteIds(
        Array.isArray(parsed)
          ? parsed.filter((item): item is string => typeof item === "string")
          : []
      );
    } catch {
      setReadNoteIds([]);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || currentUser.role === "Admin") return;
    setOpenTicketIds((prev) => {
      const next = prev.filter((id) =>
        visibleTickets.some((ticket) => ticket.id === id)
      );
      return next.length === prev.length ? prev : next;
    });
    if (String(activeTab).startsWith("ticket-")) {
      const id = Number(String(activeTab).slice("ticket-".length));
      if (!visibleTickets.some((ticket) => ticket.id === id)) {
        setActiveTab("tickets");
      }
    }
  }, [currentUser, visibleTickets, activeTab]);

  const markNoteRead = (id: string) => {
    setReadNoteIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      if (currentUser) {
        try {
          localStorage.setItem(
            `itasm-read-notes-${currentUser.id}`,
            JSON.stringify(next)
          );
        } catch {
          // ignore storage errors
        }
      }
      return next;
    });
  };

  const canManageIT = currentRole === "Admin" || currentRole === "IT Staff";
  const isAdmin = currentRole === "Admin";

  const promptSignIn = () => {
    setActiveTab("home");
    notify("Sign in or create an account to open this module.", "error");
    window.setTimeout(() => {
      document
        .getElementById("itasm-auth")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  };

  const goToTab = (tab: TabKey) => {
    if (tab !== "home" && !isSignedIn) {
      promptSignIn();
      return;
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openTicketTab = (id: number) => {
    if (!isSignedIn) {
      promptSignIn();
      return;
    }
    if (data && currentUser && currentUser.role !== "Admin") {
      const ticket = visibleTickets.find((item) => item.id === id);
      if (!ticket || !ticketVisibleToUser(ticket, currentUser)) {
        notify("That ticket is outside this role.", "error");
        return;
      }
    }
    setOpenTicketIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveTab(ticketPane(id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeTicketTab = (id: number) => {
    setOpenTicketIds((prev) => prev.filter((openId) => openId !== id));
    setActiveTab((current) =>
      current === ticketPane(id) ? "tickets" : current
    );
  };

  const handleSignOut = () => {
    writePersistedSession(null);
    setIsSignedIn(false);
    setSelectedUserId(null);
    setOpenTicketIds([]);
    setShowLoginModal(false);
    setLoginEmail("");
    setLoginPassword("");
    setActiveTab("home");
    notify("Signed out. Sign in again to open the workspace.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleQuickLogin = (role: UserRole, email: string) => {
    setCurrentRole(role);
    const matched = data?.users.find(
      (u) => u.email.toLowerCase() === email.toLowerCase()
    );
    if (matched) {
      setSelectedUserId(matched.id);
      setLoginPassword(matched.password || "");
    }
    setLoginEmail(email);
    setIsSignedIn(true);
    setShowLoginModal(false);
    setActiveTab("dashboard");
    window.scrollTo({ top: 0, behavior: "smooth" });
    notify(`Signed in as ${role}.`);
  };

  const handleFormLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "login",
          email: loginEmail,
          password: loginPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Invalid credentials");
      const matched: User = json.user;
      setCurrentRole(matched.role);
      setSelectedUserId(matched.id);
      setIsSignedIn(true);
      setShowLoginModal(false);
      setActiveTab("dashboard");
      window.scrollTo({ top: 0, behavior: "smooth" });
      notify(`Logged in as ${matched.name} (${matched.role}).`);
    } catch (err: unknown) {
      notify(
        err instanceof Error
          ? err.message
          : "Invalid email or password.",
        "error"
      );
    }
  };

  const handleResetDemo = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/state", { method: "POST" });
      if (!res.ok) throw new Error("Failed to reset demo data");
      await fetchState();
      notify("Demo database reset to initial seed state.");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Reset failed", "error");
    } finally {
      setLoading(false);
    }
  };

  // AI Auto-Categorize handler
  const handleAiCategorize = async () => {
    if (!ticketTitle.trim() && !ticketDesc.trim()) {
      notify(
        "Enter a ticket title or description first for AI analysis.",
        "error"
      );
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai-categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: ticketTitle,
          description: ticketDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "AI classification failed");

      setTicketCategory(json.category);
      setTicketPriority(json.priority);
      if (json.suggestedType) setTicketType(json.suggestedType);
      setAiRationale(json.explanation);
      setAiSource(
        json.source === "openai" ? "OpenAI GPT-4o-mini" : "Smart Keyword Engine"
      );
      notify(`AI classified as ${json.category} (${json.priority} priority).`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "AI error", "error");
    } finally {
      setAiLoading(false);
    }
  };

  // Create Ticket handler
  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketTitle.trim() || !ticketDesc.trim()) {
      notify("Please provide both a title and description.", "error");
      return;
    }
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: ticketType,
          title: ticketTitle,
          description: ticketDesc,
          category: ticketCategory,
          priority: ticketPriority,
          created_by: currentUser?.id ?? 3,
          ai_explanation: aiRationale || undefined,
          approval_flow: activeCatalog === "laptop" ? "laptop" : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create ticket");
      setTicketTitle("");
      setTicketDesc("");
      setAiRationale("");
      setAiSource("");
      setActiveCatalog("");
      await fetchState();
      if (json.ticket?.id) {
        openTicketTab(json.ticket.id);
      }
      const opened = json.ticket
        ? formatTicketNumber(json.ticket)
        : "Ticket";
      notify(
        json.ticket?.approval_flow === "laptop"
          ? `${opened} is waiting for a manager, then IT.`
          : json.ticket?.type === "Service Request" || json.ticket?.type === "Change"
            ? `${opened} submitted and is pending approval.`
            : `${opened} submitted.`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Failed to submit", "error");
    }
  };

  // Update Ticket Status handler
  const handleUpdateTicketStatus = async (id: number, status: TicketStatus) => {
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status,
          actorRole: currentRole,
          actorName: currentUser?.name,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update ticket");
      await fetchState();
      const updated = json.ticket ? formatTicketNumber(json.ticket) : `#${id}`;
      notify(`${updated} marked as ${status}.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Update failed", "error");
    }
  };

  const handleAssignTicket = async (id: number, assignedTo: number | null) => {
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          assigned_to: assignedTo,
          actorRole: currentRole,
          actorName: currentUser?.name,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to assign ticket");
      await fetchState();
      notify(
        assignedTo
          ? `${json.ticket ? formatTicketNumber(json.ticket) : `#${id}`} assigned to ${json.ticket?.assignee_name || "IT"}.`
          : `${json.ticket ? formatTicketNumber(json.ticket) : `#${id}`} is unassigned.`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Assign failed", "error");
    }
  };

  const handlePostActivity = async (
    id: number,
    text: string,
    kind: "work_note" | "comment"
  ) => {
    const trimmed = text.trim();
    if (!trimmed) {
      notify("Enter a note or comment before posting.", "error");
      throw new Error("Empty activity entry");
    }
    const res = await fetch("/api/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        comment: trimmed,
        commentKind: kind,
        actorRole: currentRole,
        actorName: currentUser?.name,
        actorId: currentUser?.id,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      const message = json.error || "Failed to post";
      notify(message, "error");
      throw new Error(message);
    }
    await fetchState();
    const label = json.ticket ? formatTicketNumber(json.ticket) : `#${id}`;
    notify(
      kind === "work_note"
        ? `Work note added to ${label}.`
        : `Comment added to ${label}.`
    );
  };

  const applyCatalogShortcut = (shortcutId: string) => {
    const shortcut = CATALOG_SHORTCUTS.find((item) => item.id === shortcutId);
    if (!shortcut) return;
    setTicketType(shortcut.type);
    setTicketCategory(shortcut.category);
    setTicketPriority(shortcut.priority);
    setActiveCatalog(shortcut.id);
    notify(
      `${shortcut.label} filled in: ${shortcut.type}, ${shortcut.category}, ${shortcut.priority}.`
    );
  };

  // Create Asset handler
  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssetTag.trim() || !newAssetName.trim()) {
      notify("Asset tag and device name are required.", "error");
      return;
    }
    try {
      const assignedId = newAssetAssignedUser
        ? Number(newAssetAssignedUser)
        : null;
      const res = await fetch("/api/assets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          asset_tag: newAssetTag,
          name: newAssetName,
          category: newAssetCategory,
          status: assignedId ? "Assigned" : "Available",
          assigned_user_id: assignedId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add asset");
      setNewAssetTag("");
      setNewAssetName("");
      setNewAssetAssignedUser("");
      await fetchState();
      notify(`Hardware asset ${json.asset.asset_tag} added.`);
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : "Error adding asset",
        "error"
      );
    }
  };

  // Update Asset handler
  const handleUpdateAsset = async (
    id: number,
    updates: { status?: AssetStatus; assigned_user_id?: number | null }
  ) => {
    try {
      const res = await fetch("/api/assets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...updates }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update asset");
      await fetchState();
      notify(`Updated asset ${json.asset.asset_tag}.`);
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : "Asset update error",
        "error"
      );
    }
  };

  // Create License handler
  const handleCreateLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSoftwareName.trim() || !newVendor.trim()) {
      notify("Software name and vendor are required.", "error");
      return;
    }
    try {
      const res = await fetch("/api/licenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          software_name: newSoftwareName,
          vendor: newVendor,
          total_seats: Number(newTotalSeats),
          used_seats: Number(newUsedSeats),
          expiration_date: newExpiration,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add license");
      setNewSoftwareName("");
      setNewVendor("");
      await fetchState();
      notify(`License for ${json.license.software_name} added.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "License error", "error");
    }
  };

  // Adjust License Seats handler
  const handleLicenseSeatDelta = async (id: number, delta: number) => {
    try {
      const res = await fetch("/api/licenses", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, delta }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update seats");
      await fetchState();
      notify(
        `${json.license.software_name}: ${json.license.used_seats}/${json.license.total_seats} seats used.`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Seat update error", "error");
    }
  };

  // Create User handler
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserEmail.trim()) {
      notify("Name and email are required.", "error");
      return;
    }
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUserName,
          email: newUserEmail,
          password: newUserPassword.trim() || "welcome123",
          role: newUserRole,
          department: newUserDept || "General",
          actorRole: currentRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create user");
      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserDept("");
      await fetchState();
      notify(
        `Added user ${json.user.name} (${json.user.email} / ${json.user.password}).`
      );
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Error adding user", "error");
    }
  };

  // Update User Role handler
  const handleUpdateUserRole = async (id: number, role: UserRole) => {
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, role, actorRole: currentRole }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update role");
      await fetchState();
      notify(`Updated ${json.user.name}'s role to ${role}.`);
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Role update error", "error");
    }
  };

  // Delete User handler
  const handleDeleteUser = async (userToDelete: User) => {
    if (currentUser && userToDelete.id === currentUser.id) {
      notify("You cannot remove your own currently active user session.", "error");
      return;
    }
    try {
      const res = await fetch(`/api/users?id=${userToDelete.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: userToDelete.id,
          actorRole: currentRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to remove user");
      await fetchState();
      notify(
        `Removed user ${userToDelete.name} and unassigned any linked hardware assets.`
      );
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : "Error removing user",
        "error"
      );
    }
  };

  const openKnowledgeArticle = (articleId: string) => {
    const article = KNOWLEDGE_ARTICLES.find((item) => item.id === articleId);
    if (!article || !data) return;
    const revision = (data.knowledgeRevisions ?? []).find(
      (item) => item.articleId === articleId
    );
    setKnowledgeTitle(revision?.title ?? article.title);
    setKnowledgeBody(revision?.body ?? article.body);
    setOpenKnowledgeId(articleId);
  };

  const requestKnowledgeEdit = async (articleId: string) => {
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          articleId,
          actorId: currentUser?.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not request edit access");
      await fetchState();
      notify("Edit request sent. An admin has to approve it.");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Could not request edit access", "error");
    }
  };

  const approveKnowledgeEdit = async (requestId: number) => {
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          requestId,
          actorId: currentUser?.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not approve edit access");
      await fetchState();
      notify("Edit access approved.");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Could not approve edit access", "error");
    }
  };

  const saveKnowledgeArticle = async (articleId: string) => {
    try {
      const res = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          articleId,
          actorId: currentUser?.id,
          title: knowledgeTitle,
          body: knowledgeBody,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not save the article");
      await fetchState();
      notify("Article saved.");
    } catch (err: unknown) {
      notify(err instanceof Error ? err.message : "Could not save the article", "error");
    }
  };

  if (loading || !data || !sessionReady) {
    return (
      <div className="app-shell relative z-10 min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-slate-200 font-medium">
          <div className="h-5 w-5 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          Loading IT Asset &amp; Service Management System...
        </div>
      </div>
    );
  }

  // Computed metrics for Dashboard
  const totalAssets = data.assets.length;
  const assignedAssets = data.assets.filter(
    (a) => a.status === "Assigned"
  ).length;
  const availableAssets = data.assets.filter(
    (a) => a.status === "Available"
  ).length;
  const totalSeats = data.licenses.reduce((s, l) => s + l.total_seats, 0);
  const usedSeats = data.licenses.reduce((s, l) => s + l.used_seats, 0);
  const openTicketsCount = visibleTickets.filter(
    (t) => t.status !== "Resolved" && t.status !== "Closed"
  ).length;
  const pastDueCount = visibleTickets.filter((t) =>
    ticketIsPastDue(t.status, t.due_at)
  ).length;
  const pendingApprovalCount = visibleTickets.filter(
    (t) =>
      t.status === "Pending approval" || t.status === "Pending IT approval"
  ).length;
  const resolvedTicketsCount = visibleTickets.filter(
    (t) => t.status === "Resolved" || t.status === "Closed"
  ).length;

  const filteredTickets = visibleTickets.filter((t) => {
    if (ticketFilterStatus !== "All" && t.status !== ticketFilterStatus)
      return false;
    if (ticketFilterCategory !== "All" && t.category !== ticketFilterCategory)
      return false;
    if (ticketSearch.trim()) {
      const q = ticketSearch.toLowerCase();
      return (
        formatTicketNumber(t).toLowerCase().includes(q) ||
        String(t.id).includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.creator_name || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const licenseAlertText = licenseAlert(data.licenses);

  const filteredAssets = data.assets.filter((a) => {
    if (assetMineOnly && a.assigned_user_id !== currentUser?.id) return false;
    if (assetStatusFilter !== "All" && a.status !== assetStatusFilter)
      return false;
    if (assetSearch.trim()) {
      const q = assetSearch.toLowerCase();
      return (
        a.asset_tag.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.assigned_user_name || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const categories: TicketCategory[] = [
    "Hardware",
    "Software",
    "Network",
    "Access",
  ];
  const priorities: TicketPriority[] = ["High", "Medium", "Low"];
  const statuses: TicketStatus[] = WORKFLOW_STATUSES;
  const assignableUsers = data.users.filter(
    (u) => u.role === "IT Staff" || u.role === "Admin"
  );
  const mainTabClass = (isActive: boolean) =>
    `flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
      isActive
        ? "border-blue-500 text-white bg-slate-800/50"
        : "border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/30"
    }`;
  const leadingTabs: { id: TabKey; label: string; icon: typeof Home }[] = [
    { id: "home", label: "Home", icon: Home },
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "tickets", label: "Tickets", icon: TicketIcon },
    { id: "new-ticket", label: "New Ticket", icon: Plus },
    { id: "knowledge", label: "Knowledge", icon: BookOpen },
  ];
  const activeTicketId = String(activeTab).startsWith("ticket-")
    ? Number(String(activeTab).slice("ticket-".length))
    : null;
  const activeTicket =
    activeTicketId == null
      ? undefined
      : visibleTickets.find((ticket) => ticket.id === activeTicketId);
  const trailingTabs: { id: TabKey; label: string; icon: typeof Home }[] = [
    { id: "assets", label: "Assets", icon: Monitor },
    { id: "licenses", label: "Licenses", icon: KeyRound },
    { id: "users", label: "Users", icon: UsersIcon },
    { id: "reports", label: "Reports", icon: BarChart3 },
  ];

  const headerQuery = globalQuery.trim().toLowerCase();
  const headerSearchHits: {
    key: string;
    kind: "Ticket" | "Asset" | "License" | "User" | "Article";
    label: string;
    detail: string;
    ticketId?: number;
    focusId?: string;
    focus?: string;
  }[] = [];
  if (headerQuery) {
    for (const ticket of visibleTickets) {
      const number = formatTicketNumber(ticket);
      const hay = `${number} ${ticket.title} ${ticket.description}`.toLowerCase();
      if (!hay.includes(headerQuery)) continue;
      headerSearchHits.push({
        key: `ticket-${ticket.id}`,
        kind: "Ticket",
        label: `${number} · ${ticket.title}`,
        detail: `${ticket.status} · ${ticket.type}`,
        ticketId: ticket.id,
      });
    }
    for (const asset of data.assets) {
      const hay = `${asset.asset_tag} ${asset.name} ${asset.category}`.toLowerCase();
      if (!hay.includes(headerQuery)) continue;
      headerSearchHits.push({
        key: `asset-${asset.id}`,
        kind: "Asset",
        label: `${asset.asset_tag} · ${asset.name}`,
        detail: `${asset.status} · ${asset.category}`,
        focusId: String(asset.id),
        focus: asset.asset_tag,
      });
    }
    for (const license of data.licenses) {
      const hay = `${license.software_name} ${license.vendor}`.toLowerCase();
      if (!hay.includes(headerQuery)) continue;
      headerSearchHits.push({
        key: `license-${license.id}`,
        kind: "License",
        label: license.software_name,
        detail: license.vendor,
        focusId: String(license.id),
      });
    }
    for (const person of data.users) {
      const hay =
        `${person.name} ${person.email} ${person.department} ${person.role}`.toLowerCase();
      if (!hay.includes(headerQuery)) continue;
      headerSearchHits.push({
        key: `user-${person.id}`,
        kind: "User",
        label: person.name,
        detail: `${person.role} · ${person.department}`,
        focusId: String(person.id),
      });
    }
    const revisions = data.knowledgeRevisions ?? [];
    for (const article of KNOWLEDGE_ARTICLES) {
      const revision = revisions.find((item) => item.articleId === article.id);
      const title = revision?.title ?? article.title;
      const body = revision?.body ?? article.body;
      const hay = `${title} ${body}`.toLowerCase();
      if (!hay.includes(headerQuery)) continue;
      headerSearchHits.push({
        key: `article-${article.id}`,
        kind: "Article",
        label: title,
        detail: "Knowledge",
        focusId: article.id,
      });
    }
  }
  const shownHits = headerSearchHits.slice(0, 12);
  const unreadCount = deskNotes.filter(
    (note) => !readNoteIds.includes(note.id)
  ).length;

  const openSearchHit = (hit: (typeof headerSearchHits)[number]) => {
    setGlobalQuery("");
    if (hit.kind === "Ticket" && hit.ticketId) {
      openTicketTab(hit.ticketId);
      return;
    }
    if (hit.kind === "Asset" && hit.focusId) {
      setAssetMineOnly(false);
      setAssetStatusFilter("All");
      setAssetSearch(hit.focus || "");
      setListFocus({ kind: "asset", id: hit.focusId });
      goToTab("assets");
      return;
    }
    if (hit.kind === "License" && hit.focusId) {
      setListFocus({ kind: "license", id: hit.focusId });
      goToTab("licenses");
      return;
    }
    if (hit.kind === "User" && hit.focusId) {
      setListFocus({ kind: "user", id: hit.focusId });
      goToTab("users");
      return;
    }
    if (hit.kind === "Article" && hit.focusId) {
      openKnowledgeArticle(hit.focusId);
      goToTab("knowledge");
    }
  };

  return (
    <div
      className={`app-shell relative z-10 min-h-screen flex flex-col bg-slate-50 text-slate-900 transition-colors duration-200 ${
        darkMode ? "dark dark-theme" : ""
      }`}
    >
      {/* Login / Quick-Switch Modal (Module 1 Login Screen) */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold">
                  IT
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    ITASM Sign In
                  </h2>
                  <p className="text-xs text-slate-500">
                    Module 1 &mdash; Role-Based Authentication
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* 1-Click Demo Role Switcher */}
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1-Click Demo Login (Select Role)
              </p>
              <div className="space-y-2">
                {DEMO_ACCOUNTS.map((acct) => {
                  const active = currentRole === acct.role;
                  return (
                    <button
                      key={acct.role}
                      type="button"
                      onClick={() => handleQuickLogin(acct.role, acct.email)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                        active
                          ? "border-blue-600 bg-blue-50/60"
                          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {acct.name}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {acct.desc}
                        </p>
                      </div>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-900 text-white shrink-0">
                        {acct.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={handleFormLogin}
              className="space-y-3 pt-3 border-t border-slate-200"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Or Sign In with Email &amp; Password
              </p>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Corporate Email
                </label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                Sign In
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Top Header */}
      <header className="app-header bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => goToTab("home")}
            className="flex items-center gap-3 text-left cursor-pointer group"
            title="Return to 3D Interactive Home Page"
          >
            <div className="h-9 w-9 rounded-lg bg-blue-600 group-hover:bg-blue-500 transition-colors flex items-center justify-center font-bold text-lg shadow-sm">
              IT
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-base sm:text-lg tracking-tight">
                  ITASM Portal
                </h1>
                <span className="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">
                  CIS 534 Course Project
                </span>
              </div>
              <p className="text-xs text-slate-400">
                IT Asset &amp; Service Management System with AI Ticket Triage
              </p>
            </div>
          </button>

          {/* Role switcher (signed-in only), account, theme, and demo reset */}
          <div className="flex flex-wrap items-center gap-2.5">
            {isSignedIn && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                <input
                  type="search"
                  value={globalQuery}
                  onChange={(event) => setGlobalQuery(event.target.value)}
                  placeholder="Search tickets, assets, licenses, users, articles"
                  aria-label="Search tickets, assets, licenses, users, and articles"
                  className="w-full text-xs rounded-lg bg-slate-800 border border-slate-700 pl-8 pr-2 py-1.5 text-slate-100 placeholder:text-slate-500"
                />
                {headerQuery && (
                  <div className="absolute left-0 mt-1 w-80 max-h-80 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 shadow-xl z-50">
                    {shownHits.length === 0 ? (
                      <p className="text-xs text-slate-400 px-3 py-3">
                        Nothing matches that search.
                      </p>
                    ) : (
                      shownHits.map((hit) => (
                        <button
                          key={hit.key}
                          type="button"
                          onMouseDown={(event) => {
                            event.preventDefault();
                            openSearchHit(hit);
                          }}
                          className="w-full text-left px-3 py-2 hover:bg-slate-800 cursor-pointer border-b border-slate-800 last:border-b-0"
                        >
                          <span className="block text-[10px] uppercase tracking-wide text-slate-500">
                            {hit.kind}
                          </span>
                          <span className="block text-xs text-slate-100">
                            {hit.label}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {hit.detail}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
            {isSignedIn && currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((open) => !open)}
                  className="relative flex items-center justify-center h-8 w-8 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-red-600 text-[10px] font-semibold text-white flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 mt-1 w-72 max-h-80 overflow-y-auto rounded-lg border border-slate-700 bg-slate-900 shadow-xl z-30">
                    {deskNotes.length === 0 ? (
                      <p className="text-xs text-slate-400 px-3 py-3">
                        No notifications yet.
                      </p>
                    ) : (
                      deskNotes.map((note) => {
                        const read = readNoteIds.includes(note.id);
                        return (
                          <button
                            key={note.id}
                            type="button"
                            onClick={() => {
                              markNoteRead(note.id);
                              setBellOpen(false);
                              openTicketTab(note.ticketId);
                            }}
                            className={`w-full text-left px-3 py-2 text-xs cursor-pointer border-b border-slate-800 last:border-b-0 ${
                              read
                                ? "text-slate-500"
                                : "text-slate-100 hover:bg-slate-800"
                            }`}
                          >
                            {note.text}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
            {isSignedIn && (
              <div className="flex items-center bg-slate-800 p-1 rounded-lg border border-slate-700">
                <span className="text-xs text-slate-400 px-2 hidden sm:inline">
                  1-Click Role:
                </span>
                {(["Admin", "IT Staff", "Manager", "Employee"] as UserRole[]).map((role) => {
                  const active = currentRole === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setCurrentRole(role);
                        setSelectedUserId(ROLE_DEFAULT_USER_ID[role]);
                        notify(`Switched active demo role to ${role}.`);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-blue-600 text-white shadow-xs"
                          : "text-slate-300 hover:text-white hover:bg-slate-700"
                      }`}
                    >
                      {role}
                    </button>
                  );
                })}
              </div>
            )}

            {currentUser && (
              <button
                type="button"
                onClick={() => setShowLoginModal(true)}
                className="flex items-center gap-2 text-xs bg-slate-800/90 hover:bg-slate-700 border border-slate-700 px-3 py-1.5 rounded-lg cursor-pointer"
                title="Open Login & Role Switcher Modal"
              >
                {currentRole === "Admin" ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                ) : currentRole === "IT Staff" ? (
                  <Wrench className="w-3.5 h-3.5 text-sky-400" />
                ) : currentRole === "Manager" ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-violet-300" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span className="text-slate-200 font-medium">
                  {currentUser.name}
                </span>
              </button>
            )}

            {isSignedIn && (
              <button
                type="button"
                onClick={handleSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                title="Sign out and return to the Home tour"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            )}

            <button
              type="button"
              onClick={toggleDarkMode}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
              title={
                darkMode
                  ? "Switch to Light Mode"
                  : "Switch to Dark Mode"
              }
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-300" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
              title="Reset database to initial demo seed data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex overflow-x-auto border-t border-slate-800/80">
          {leadingTabs
            .filter((tab) => isSignedIn || tab.id === "home")
            .map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={mainTabClass(activeTab === tab.id)}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
          {isSignedIn &&
            openTicketIds.map((id) => {
              const ticket = visibleTickets.find((item) => item.id === id);
              if (!ticket) return null;
              const label = formatTicketNumber(ticket);
              const pane = ticketPane(id);
              const isActive = activeTab === pane;
              return (
                <div
                  key={pane}
                  className={`flex items-center border-b-2 whitespace-nowrap ${
                    isActive
                      ? "border-blue-500 text-white bg-slate-800/50"
                      : "border-transparent text-slate-400"
                  }`}
                >
                  <button
                    type="button"
                    title={ticket.title}
                    onClick={() => openTicketTab(id)}
                    className={`flex items-center gap-2 pl-4 pr-1 py-3 text-xs sm:text-sm font-medium cursor-pointer ${
                      isActive ? "text-white" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <TicketIcon className="w-4 h-4" />
                    {label}
                  </button>
                  <button
                    type="button"
                    aria-label={`Close ${label}`}
                    title={`Close ${label}`}
                    onClick={() => closeTicketTab(id)}
                    className="mr-2 p-1 rounded hover:bg-slate-700/80 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          {trailingTabs
            .filter(() => isSignedIn)
            .map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => goToTab(tab.id)}
                  className={mainTabClass(activeTab === tab.id)}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                </button>
              );
            })}
        </div>
      </header>

      {/* Notification Banner */}
      {bannerMessage && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            className={`flex items-center justify-between px-4 py-2.5 rounded-lg text-sm border ${
              bannerMessage.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {bannerMessage.type === "error" ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{bannerMessage.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              className="text-xs underline ml-4 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex-1 space-y-6">
        {/* ================= HOME (3D WALKTHROUGH) TAB ================= */}
        {activeTab === "home" && (
          <HomeWalkthrough3D
            data={{ ...data, tickets: visibleTickets }}
            currentRole={currentRole}
            currentUser={currentUser}
            onSelectTab={(tab) => goToTab(tab)}
            onSwitchRole={(role) => {
              if (!isSignedIn) {
                promptSignIn();
                return;
              }
              setCurrentRole(role);
              setSelectedUserId(ROLE_DEFAULT_USER_ID[role]);
              notify(`Switched active demo role to ${role}.`);
            }}
            onAuthenticateUser={async (user, isNewAccount) => {
              await fetchState();
              setCurrentRole(user.role);
              setSelectedUserId(user.id);
              setIsSignedIn(true);
              setLoginEmail("");
              setLoginPassword("");
              setActiveTab("dashboard");
              window.scrollTo({ top: 0, behavior: "smooth" });
              notify(
                isNewAccount
                  ? `Created account & signed in as ${user.name} (${user.role}).`
                  : `Signed in as ${user.name} (${user.role}).`
              );
            }}
            onNotify={notify}
          />
        )}

        {/* ================= DASHBOARD TAB ================= */}
        {activeTab === "dashboard" && isSignedIn && (
          <div className="space-y-6">
            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>Open</span>
                  <Clock className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {openTicketsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Not resolved or closed
                </p>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>Past due</span>
                  <AlertCircle className="w-4 h-4 text-red-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {pastDueCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Still open after the due time
                </p>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>Pending approval</span>
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {pendingApprovalCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Service requests waiting on approval
                </p>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>Assets</span>
                  <Monitor className="w-4 h-4 text-blue-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {totalAssets}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {assignedAssets} assigned &bull; {availableAssets} available
                </p>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>License seats</span>
                  <KeyRound className="w-4 h-4 text-indigo-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {usedSeats}{" "}
                  <span className="text-lg font-normal text-slate-400">
                    / {totalSeats}
                  </span>
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {totalSeats > 0
                    ? Math.round((usedSeats / totalSeats) * 100)
                    : 0}
                  % of seats in use
                </p>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between text-slate-500 text-xs font-medium uppercase tracking-wider">
                  <span>Resolved / Closed</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-3xl font-bold mt-2 text-slate-900">
                  {resolvedTicketsCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Finished incidents and service requests
                </p>
              </div>
            </div>

            {currentRole === "Manager" && (
              <p className="text-sm text-slate-600">
                {pendingApprovalCount} request
                {pendingApprovalCount === 1 ? "" : "s"} waiting on a manager.
                Open the ticket to approve it.
              </p>
            )}

            {licenseAlertText && (
              <button
                type="button"
                onClick={() => goToTab("licenses")}
                className="w-full text-left rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 cursor-pointer"
              >
                {licenseAlertText} Open Licenses.
              </button>
            )}

            {/* Breakdown Charts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* By Category */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <h2 className="text-sm font-semibold text-slate-800 mb-4">
                  Tickets by AI Category
                </h2>
                <div className="space-y-3">
                  {categories.map((cat) => {
                    const count = visibleTickets.filter(
                      (t) => t.category === cat
                    ).length;
                    const pct =
                      visibleTickets.length > 0
                        ? Math.round((count / visibleTickets.length) * 100)
                        : 0;
                    return (
                      <div key={cat}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {cat}
                          </span>
                          <span className="text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* By Priority */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <h2 className="text-sm font-semibold text-slate-800 mb-4">
                  Tickets by Priority Level
                </h2>
                <div className="space-y-3">
                  {priorities.map((prio) => {
                    const count = visibleTickets.filter(
                      (t) => t.priority === prio
                    ).length;
                    const pct =
                      visibleTickets.length > 0
                        ? Math.round((count / visibleTickets.length) * 100)
                        : 0;
                    const barColor =
                      prio === "High"
                        ? "bg-red-500"
                        : prio === "Medium"
                        ? "bg-amber-500"
                        : "bg-slate-400";
                    return (
                      <div key={prio}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {prio} Priority
                          </span>
                          <span className="text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* By Status */}
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <h2 className="text-sm font-semibold text-slate-800 mb-4">
                  Ticket Workflow Status
                </h2>
                <div className="space-y-3">
                  {statuses.map((st) => {
                    const count = visibleTickets.filter(
                      (t) => t.status === st
                    ).length;
                    const pct =
                      visibleTickets.length > 0
                        ? Math.round((count / visibleTickets.length) * 100)
                        : 0;
                    const barColor =
                      st === "Pending approval"
                        ? "bg-violet-500"
                        : st === "Pending IT approval"
                        ? "bg-fuchsia-500"
                        : st === "Approved"
                        ? "bg-sky-500"
                        : st === "Open"
                        ? "bg-blue-500"
                        : st === "In Progress"
                        ? "bg-amber-500"
                        : st === "Resolved"
                        ? "bg-emerald-500"
                        : "bg-slate-400";
                    return (
                      <div key={st}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-700">
                            {st}
                          </span>
                          <span className="text-slate-500">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Recent Tickets & License Alerts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Recent Support Tickets
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab("tickets")}
                    className="text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                  >
                    View all &rarr;
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {visibleTickets.slice(0, 4).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => openTicketTab(t.id)}
                      className="w-full text-left py-2.5 flex items-start justify-between gap-3 cursor-pointer hover:bg-slate-50/80"
                    >
                      <div>
                        <p className="text-xs font-medium text-slate-800">
                          {formatTicketNumber(t)} &middot; {t.title}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {t.type} &bull; {t.category} &bull; {t.creator_name}
                        </p>
                      </div>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          t.priority === "High"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : t.priority === "Medium"
                            ? "bg-amber-50 text-amber-700 border border-amber-200"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {t.priority}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-800">
                    Software License Capacity
                  </h2>
                  <button
                    type="button"
                    onClick={() => goToTab("licenses")}
                    className="text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                  >
                    Manage seats &rarr;
                  </button>
                </div>
                <div className="space-y-3">
                  {data.licenses.slice(0, 4).map((lic) => {
                    const pct = Math.round(
                      (lic.used_seats / lic.total_seats) * 100
                    );
                    const nearFull = pct >= 90;
                    return (
                      <div key={lic.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="font-medium text-slate-800">
                            {lic.software_name}
                          </span>
                          <span
                            className={
                              nearFull
                                ? "text-red-600 font-semibold"
                                : "text-slate-500"
                            }
                          >
                            {lic.used_seats} / {lic.total_seats} seats ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              nearFull ? "bg-red-500" : "bg-indigo-600"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TICKETS TAB ================= */}
        {activeTab === "tickets" && isSignedIn && (
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Ticket queue
                </h2>
                <p className="text-xs text-slate-500">
                  {currentRole === "Admin"
                    ? "Every ticket is listed. Open one to assign it, approve a request, update status, and post notes."
                    : currentRole === "IT Staff"
                      ? "Assigned tickets plus the unassigned open queue."
                      : currentRole === "Manager"
                        ? "Requests waiting on a manager. Approve them from the ticket."
                        : "Tickets you submitted. Open one to add a comment."}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToTab("new-ticket")}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New ticket
                </button>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={ticketSearch}
                    onChange={(e) => setTicketSearch(e.target.value)}
                    placeholder="Search tickets..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={ticketFilterCategory}
                  onChange={(e) => setTicketFilterCategory(e.target.value)}
                  className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                >
                  <option value="All">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={ticketFilterStatus}
                  onChange={(e) => setTicketFilterStatus(e.target.value)}
                  className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                >
                  <option value="All">All Statuses</option>
                  {statuses.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <EmptyNotice
                sentence={
                  visibleTickets.length === 0
                    ? currentRole === "Admin"
                      ? "There are no tickets in the queue yet."
                      : "No tickets are in this role's view."
                    : "No tickets match this search."
                }
                actionLabel={
                  visibleTickets.length === 0 ? "New Ticket" : "Clear search"
                }
                onAction={() => {
                  if (visibleTickets.length === 0) {
                    goToTab("new-ticket");
                    return;
                  }
                  setTicketSearch("");
                  setTicketFilterStatus("All");
                  setTicketFilterCategory("All");
                }}
              />
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Ticket</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Assignee</th>
                    <th className="py-2.5 px-3">Due</th>
                    <th className="py-2.5 pl-3 text-right"> </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredTickets.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => openTicketTab(t.id)}
                      className="hover:bg-slate-50/80 cursor-pointer"
                    >
                      <td className="py-3 pr-3 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-700">
                            {formatTicketNumber(t)}
                          </span>
                          <span className="font-medium text-slate-900">
                            {t.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                          {t.description}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Requested by {t.creator_name}
                        </p>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs text-slate-600">
                        {t.type}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span className="text-xs font-medium px-2 py-1 rounded-md bg-slate-100 text-slate-700">
                          {t.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2 py-1 rounded-full ${
                            t.priority === "High"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : t.priority === "Medium"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap">
                        <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          {t.status}
                        </span>
                        {ticketIsPastDue(t.status, t.due_at) && (
                          <span className="ml-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200">
                            Past due
                          </span>
                        )}
                        {slaState(t) && (
                          <span
                            className={`ml-1 text-[11px] font-semibold px-1.5 py-0.5 rounded border ${slaBadgeClass(
                              slaState(t) as SlaState
                            )}`}
                          >
                            {slaState(t)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs text-slate-700">
                        {t.assignee_name || "Unassigned"}
                      </td>
                      <td className="py-3 px-3 align-top whitespace-nowrap text-xs text-slate-600">
                        {t.due_at || "—"}
                      </td>
                      <td className="py-3 pl-3 align-top text-right">
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            openTicketTab(t.id);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-900 text-white cursor-pointer"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        )}

        {/* ================= NEW TICKET TAB ================= */}
        {activeTab === "new-ticket" && isSignedIn && (
          <div className="max-w-2xl">
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs h-fit">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Submit Support Ticket
                  </h2>
                  <p className="text-xs text-slate-500">
                    Log an incident or service request. It opens in its own tab
                    after you submit.
                  </p>
                </div>
                <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded font-medium">
                  AI Assisted
                </span>
              </div>

              <form onSubmit={handleCreateTicket} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Catalog shortcuts
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CATALOG_SHORTCUTS.map((shortcut) => {
                      const selected = activeCatalog === shortcut.id;
                      return (
                        <button
                          key={shortcut.id}
                          type="button"
                          onClick={() => applyCatalogShortcut(shortcut.id)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            selected
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          {shortcut.label}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Fills type, category, and priority. Service requests and
                    changes start as Pending approval. New laptop waits for a
                    manager, then IT.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Request Type
                  </label>
                  <select
                    value={ticketType}
                    onChange={(e) => {
                      setTicketType(e.target.value as TicketType);
                      setActiveCatalog("");
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Incident">Incident (Break / Fix)</option>
                    <option value="Service Request">
                      Service Request (Access / Software / Equipment)
                    </option>
                    <option value="Problem">Problem (Recurring cause)</option>
                    <option value="Change">Change (Planned update)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Summary / Title
                  </label>
                  <input
                    type="text"
                    value={ticketTitle}
                    onChange={(e) => setTicketTitle(e.target.value)}
                    placeholder="e.g., Cannot connect to office WiFi"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Detailed Description
                  </label>
                  <textarea
                    rows={3}
                    value={ticketDesc}
                    onChange={(e) => setTicketDesc(e.target.value)}
                    placeholder="Describe the issue, error messages, or software needed..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* AI Auto-Categorize Button */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleAiCategorize}
                    disabled={aiLoading}
                    className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4 text-indigo-600" />
                    {aiLoading
                      ? "Analyzing Ticket..."
                      : "AI Auto-Categorize"}
                  </button>
                </div>

                {aiRationale && (
                  <div className="rounded-lg bg-indigo-50/70 border border-indigo-200 p-3 text-xs text-indigo-950 space-y-1">
                    <div className="flex items-center justify-between font-semibold text-indigo-800">
                      <span>AI Triage Suggestion</span>
                      {aiSource && (
                        <span className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-indigo-200">
                          {aiSource}
                        </span>
                      )}
                    </div>
                    <p className="text-indigo-900 leading-relaxed">
                      {aiRationale}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={ticketCategory}
                      onChange={(e) => {
                        setTicketCategory(e.target.value as TicketCategory);
                        setActiveCatalog("");
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Hardware">Hardware</option>
                      <option value="Software">Software</option>
                      <option value="Network">Network</option>
                      <option value="Access">Access</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Priority
                    </label>
                    <select
                      value={ticketPriority}
                      onChange={(e) => {
                        setTicketPriority(e.target.value as TicketPriority);
                        setActiveCatalog("");
                      }}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Submit Ticket as {currentUser?.name.split(" ")[0]}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ================= TICKET DETAIL TAB ================= */}
        {activeTicket && isSignedIn && (
          <TicketDetailPanel
            key={activeTicket.id}
            ticket={activeTicket}
            currentRole={currentRole}
            currentUser={currentUser}
            canManageIT={canManageIT}
            assignableUsers={assignableUsers}
            statusOptions={statusesForTicket(activeTicket)}
            pastDue={ticketIsPastDue(activeTicket.status, activeTicket.due_at)}
            onOpenArticle={(articleId) => {
              openKnowledgeArticle(articleId);
              goToTab("knowledge");
            }}
            onUpdateStatus={(status) =>
              handleUpdateTicketStatus(activeTicket.id, status)
            }
            onAssign={(userId) => handleAssignTicket(activeTicket.id, userId)}
            onPost={(text, kind) =>
              handlePostActivity(activeTicket.id, text, kind)
            }
          />
        )}

        {/* ================= KNOWLEDGE TAB ================= */}
        {activeTab === "knowledge" && isSignedIn && (() => {
          const requests = data.knowledgeRequests ?? [];
          const revisions = data.knowledgeRevisions ?? [];
          const articles = KNOWLEDGE_ARTICLES.map((article) => {
            const revision = revisions.find((item) => item.articleId === article.id);
            return revision
              ? { ...article, title: revision.title, body: revision.body }
              : article;
          });
          const query = knowledgeQuery.trim().toLowerCase();
          const filtered = articles.filter((article) => {
            if (!query) return true;
            return (
              article.title.toLowerCase().includes(query) ||
              article.body.toLowerCase().includes(query)
            );
          });
          const openArticle = articles.find((article) => article.id === openKnowledgeId);
          const myRequest = openArticle
            ? requests.find(
                (item) =>
                  item.articleId === openArticle.id && item.userId === currentUser?.id
              )
            : undefined;
          const pendingForArticle = openArticle
            ? requests.filter(
                (item) => item.articleId === openArticle.id && item.status === "Pending"
              )
            : [];
          const canEdit = Boolean(
            openArticle && (isAdmin || myRequest?.status === "Approved")
          );
          const waiting = requests.filter((item) => item.status === "Pending");

          if (openArticle) {
            return (
              <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4 max-w-3xl">
                <button
                  type="button"
                  onClick={() => setOpenKnowledgeId(null)}
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  Back to articles
                </button>
                {canEdit ? (
                  <div className="space-y-3">
                    <input
                      value={knowledgeTitle}
                      onChange={(event) => setKnowledgeTitle(event.target.value)}
                      aria-label="Article title"
                      className="w-full text-base font-semibold rounded-lg border border-slate-300 px-3 py-2 bg-white"
                    />
                    <textarea
                      value={knowledgeBody}
                      onChange={(event) => setKnowledgeBody(event.target.value)}
                      rows={8}
                      aria-label="Article text"
                      className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => saveKnowledgeArticle(openArticle.id)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    >
                      Save article
                    </button>
                  </div>
                ) : (
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {openArticle.title}
                    </h2>
                    <p className="text-sm text-slate-700 mt-3 leading-relaxed">
                      {openArticle.body}
                    </p>
                  </div>
                )}
                <p className="text-xs text-slate-500">
                  Created by {openArticle.contributor} · {openArticle.createdAt}
                </p>
                {!isAdmin && myRequest?.status === "Approved" && (
                  <p className="text-xs text-emerald-700">
                    An admin approved your edit access.
                  </p>
                )}
                {!isAdmin && myRequest?.status === "Pending" && (
                  <p className="text-xs text-amber-800">
                    Edit request is waiting for an admin.
                  </p>
                )}
                {!isAdmin && !myRequest && (
                  <button
                    type="button"
                    onClick={() => requestKnowledgeEdit(openArticle.id)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Request access to edit
                  </button>
                )}
                {isAdmin && pendingForArticle.length > 0 && (
                  <div className="space-y-2">
                    {pendingForArticle.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2"
                      >
                        <p className="text-xs text-amber-900">
                          {item.userName} requested edit access · {item.requestedAt}
                        </p>
                        <button
                          type="button"
                          onClick={() => approveKnowledgeEdit(item.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
                        >
                          Approve
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4 max-w-3xl">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Knowledge
                </h2>
                <p className="text-xs text-slate-500">
                  Open an article to read it. Search matches the title and the
                  article.
                </p>
              </div>
              {isAdmin && waiting.length > 0 && (
                <div className="space-y-2">
                  {waiting.map((item) => {
                    const named = articles.find((article) => article.id === item.articleId);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => openKnowledgeArticle(item.articleId)}
                          className="text-left text-xs text-amber-900 cursor-pointer hover:underline"
                        >
                          {item.userName} wants to edit {named?.title ?? "an article"}
                        </button>
                        <button
                          type="button"
                          onClick={() => approveKnowledgeEdit(item.id)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white cursor-pointer"
                        >
                          Approve
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="search"
                  value={knowledgeQuery}
                  onChange={(event) => setKnowledgeQuery(event.target.value)}
                  placeholder="Search articles"
                  aria-label="Search knowledge articles"
                  className="w-full text-sm rounded-lg border border-slate-300 pl-8 pr-3 py-2 bg-white"
                />
              </div>
              {filtered.length === 0 ? (
                <EmptyNotice
                  sentence="No articles match that search."
                  actionLabel="Clear search"
                  onAction={() => setKnowledgeQuery("")}
                />
              ) : (
                <div className="space-y-2">
                  {filtered.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => openKnowledgeArticle(article.id)}
                      className="w-full text-left rounded-lg border border-slate-200 p-4 hover:bg-slate-50 cursor-pointer"
                    >
                      <h3 className="text-sm font-semibold text-slate-900">
                        {article.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Created by {article.contributor} · {article.createdAt}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* ================= HARDWARE ASSETS TAB ================= */}
        {activeTab === "assets" && isSignedIn && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add Hardware Asset Form */}
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs h-fit">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Register Hardware Asset
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Add laptops, monitors, or networking gear to inventory
              </p>

              {canManageIT ? (
                <form onSubmit={handleCreateAsset} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Asset Tag
                    </label>
                    <input
                      id="register-asset-tag"
                      type="text"
                      value={newAssetTag}
                      onChange={(e) => setNewAssetTag(e.target.value)}
                      placeholder="e.g., AST-1009"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Device Model / Name
                    </label>
                    <input
                      type="text"
                      value={newAssetName}
                      onChange={(e) => setNewAssetName(e.target.value)}
                      placeholder='e.g., MacBook Air 15" (M3)'
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Category
                    </label>
                    <select
                      value={newAssetCategory}
                      onChange={(e) => setNewAssetCategory(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="Laptop">Laptop</option>
                      <option value="Monitor">Monitor</option>
                      <option value="Networking">Networking</option>
                      <option value="Printer">Printer</option>
                      <option value="Tablet">Tablet</option>
                      <option value="Server">Server</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Assign to User (Optional)
                    </label>
                    <select
                      value={newAssetAssignedUser}
                      onChange={(e) => setNewAssetAssignedUser(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="">-- Unassigned (Available) --</option>
                      {data.users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.department})
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Hardware Asset
                  </button>
                </form>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
                  Switch to <strong>IT Staff</strong> or <strong>Admin</strong>{" "}
                  in the header to register or reassign hardware assets.
                </div>
              )}
            </div>

            {/* Hardware Inventory Table */}
            <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Hardware Asset Inventory
                  </h2>
                  <p className="text-xs text-slate-500">
                    Available, Assigned, Maintenance, and Retired. A device
                    links to the ticket that names its tag when that ticket is
                    in this role&apos;s view.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={assetSearch}
                      onChange={(e) => setAssetSearch(e.target.value)}
                      placeholder="Search tag, device, user..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAssetMineOnly((value) => !value)}
                    className={`text-xs font-medium rounded-lg border px-2.5 py-1.5 cursor-pointer ${
                      assetMineOnly
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    Assigned to me
                  </button>
                  <select
                    value={assetStatusFilter}
                    onChange={(e) => setAssetStatusFilter(e.target.value)}
                    className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white"
                  >
                    <option value="All">All Statuses</option>
                    <option value="Available">Available</option>
                    <option value="Assigned">Assigned</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Retired">Retired</option>
                  </select>
                </div>
              </div>

              {filteredAssets.length === 0 ? (
                <EmptyNotice
                  sentence={
                    data.assets.length === 0
                      ? "There are no devices in inventory yet."
                      : assetMineOnly
                        ? "No devices are assigned to you."
                        : "No devices match this search."
                  }
                  actionLabel={
                    data.assets.length === 0
                      ? "Register a device"
                      : "Clear search"
                  }
                  onAction={() => {
                    if (data.assets.length === 0) {
                      document.getElementById("register-asset-tag")?.focus();
                      return;
                    }
                    setAssetSearch("");
                    setAssetStatusFilter("All");
                    setAssetMineOnly(false);
                  }}
                />
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Tag</th>
                      <th className="py-2.5 px-3">Device</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Assigned User</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredAssets.map((asset) => (
                      <tr
                        key={asset.id}
                        id={`search-asset-${asset.id}`}
                        className={
                          listFocus?.kind === "asset" &&
                          listFocus.id === String(asset.id)
                            ? "bg-indigo-50"
                            : "hover:bg-slate-50/80"
                        }
                      >
                        <td className="py-3 pr-3 font-mono text-xs font-semibold text-slate-700">
                          {asset.asset_tag}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-medium text-slate-900">
                            {asset.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {asset.category}
                          </div>
                          {visibleTickets
                            .filter((ticket) =>
                              `${ticket.title} ${ticket.description}`.includes(
                                asset.asset_tag
                              )
                            )
                            .slice(0, 1)
                            .map((ticket) => (
                              <button
                                key={ticket.id}
                                type="button"
                                onClick={() => openTicketTab(ticket.id)}
                                className="text-xs text-blue-600 hover:underline cursor-pointer"
                              >
                                Requested on {formatTicketNumber(ticket)}
                              </button>
                            ))}
                        </td>
                        <td className="py-3 px-3">
                          {canManageIT ? (
                            <select
                              value={asset.status}
                              onChange={(e) =>
                                handleUpdateAsset(asset.id, {
                                  status: e.target.value as AssetStatus,
                                })
                              }
                              className="text-xs font-medium rounded-lg border border-slate-300 px-2 py-1 bg-white"
                            >
                              <option value="Available">Available</option>
                              <option value="Assigned">Assigned</option>
                              <option value="Maintenance">Maintenance</option>
                              <option value="Retired">Retired</option>
                            </select>
                          ) : (
                            <span className="text-xs font-medium px-2 py-1 rounded bg-slate-100 text-slate-700">
                              {asset.status}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {canManageIT ? (
                            <select
                              value={asset.assigned_user_id ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                handleUpdateAsset(asset.id, {
                                  assigned_user_id: val ? Number(val) : null,
                                  status: val ? "Assigned" : "Available",
                                });
                              }}
                              className="text-xs rounded-lg border border-slate-300 px-2 py-1 bg-white"
                            >
                              <option value="">-- Unassigned --</option>
                              {data.users.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-700">
                              {asset.assigned_user_name || "Unassigned"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          </div>
        )}

        {/* ================= SOFTWARE LICENSES TAB ================= */}
        {activeTab === "licenses" && isSignedIn && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add License Form */}
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs h-fit">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Add Software License
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Track subscription seat pools and renewal dates
              </p>

              {canManageIT ? (
                <form onSubmit={handleCreateLicense} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Software Product
                    </label>
                    <input
                      id="new-license-name"
                      type="text"
                      value={newSoftwareName}
                      onChange={(e) => setNewSoftwareName(e.target.value)}
                      placeholder="e.g., GitHub Enterprise Cloud"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Vendor / Publisher
                    </label>
                    <input
                      type="text"
                      value={newVendor}
                      onChange={(e) => setNewVendor(e.target.value)}
                      placeholder="e.g., GitHub / Microsoft"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Total Seats
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={newTotalSeats}
                        onChange={(e) => setNewTotalSeats(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Used Seats
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newUsedSeats}
                        onChange={(e) => setNewUsedSeats(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Expiration / Renewal Date
                    </label>
                    <input
                      type="date"
                      value={newExpiration}
                      onChange={(e) => setNewExpiration(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add License Subscription
                  </button>
                </form>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
                  Switch to <strong>IT Staff</strong> or <strong>Admin</strong>{" "}
                  to add software subscriptions or allocate seats.
                </div>
              )}
            </div>

            {/* Software Licenses Table */}
            <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Software Licenses &amp; Seat Compliance
                </h2>
                <p className="text-xs text-slate-500">
                  Monitor seat allocation and prevent over-deployment
                </p>
              </div>

              {data.licenses.length === 0 ? (
                <EmptyNotice
                  sentence="There are no software licenses yet."
                  actionLabel="Add a license"
                  onAction={() => {
                    document.getElementById("new-license-name")?.focus();
                  }}
                />
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Software</th>
                      <th className="py-2.5 px-3">Seat Utilization</th>
                      <th className="py-2.5 px-3">Expiration</th>
                      <th className="py-2.5 pl-3 text-right">Adjust Seats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {data.licenses.map((lic) => {
                      const pct = Math.round(
                        (lic.used_seats / lic.total_seats) * 100
                      );
                      const isFull = lic.used_seats >= lic.total_seats;
                      return (
                        <tr
                          key={lic.id}
                          id={`search-license-${lic.id}`}
                          className={
                            listFocus?.kind === "license" &&
                            listFocus.id === String(lic.id)
                              ? "bg-indigo-50"
                              : "hover:bg-slate-50/80"
                          }
                        >
                          <td className="py-3 pr-3">
                            <div className="font-medium text-slate-900">
                              {lic.software_name}
                            </div>
                            <div className="text-xs text-slate-500">
                              {lic.vendor}
                            </div>
                          </td>
                          <td className="py-3 px-3 min-w-[180px]">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-medium text-slate-700">
                                {lic.used_seats} / {lic.total_seats} seats
                              </span>
                              <span
                                className={
                                  isFull
                                    ? "text-red-600 font-semibold"
                                    : "text-slate-500"
                                }
                              >
                                {pct}%
                              </span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isFull ? "bg-red-500" : "bg-indigo-600"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                            {lic.expiration_date}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            {canManageIT ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLicenseSeatDelta(lic.id, -1)
                                  }
                                  disabled={lic.used_seats <= 0}
                                  className="p-1.5 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                  title="Reclaim 1 seat (-1)"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleLicenseSeatDelta(lic.id, 1)
                                  }
                                  disabled={lic.used_seats >= lic.total_seats}
                                  className="p-1.5 rounded border border-slate-300 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                  title="Assign 1 seat (+1)"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                View only
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          </div>
        )}

        {/* ================= REPORTS TAB ================= */}
        {activeTab === "reports" && isSignedIn && (
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4 max-w-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Tickets by status
                </h2>
                <p className="text-xs text-slate-500">
                  Counts follow the tickets this role can see.
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadStatusCsv(visibleTickets)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download CSV
              </button>
            </div>
            <div className="space-y-3">
              {WORKFLOW_STATUSES.map((status) => {
                const count = visibleTickets.filter(
                  (ticket) => ticket.status === status
                ).length;
                const pct =
                  visibleTickets.length > 0
                    ? Math.round((count / visibleTickets.length) * 100)
                    : 0;
                const barColor =
                  status === "Pending approval"
                    ? "bg-violet-500"
                    : status === "Pending IT approval"
                      ? "bg-fuchsia-500"
                      : status === "Approved"
                        ? "bg-sky-500"
                        : status === "Open"
                          ? "bg-blue-500"
                          : status === "In Progress"
                            ? "bg-amber-500"
                            : status === "Resolved"
                              ? "bg-emerald-500"
                              : "bg-slate-400";
                return (
                  <div key={status}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{status}</span>
                      <span className="text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= USERS TAB ================= */}
        {activeTab === "users" && isSignedIn && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add User Form (Admin Only) */}
            <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-xs h-fit">
              <h2 className="text-base font-semibold text-slate-900 mb-1">
                Add New User
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Add employees or IT staff and assign RBAC roles
              </p>

              {isAdmin ? (
                <form onSubmit={handleCreateUser} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      placeholder="e.g., Samantha Chen"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Corporate Email
                    </label>
                    <input
                      type="email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="samantha.chen@company.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Account Password
                    </label>
                    <input
                      type="text"
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="e.g., sam123 (defaults to welcome123)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={newUserDept}
                      onChange={(e) => setNewUserDept(e.target.value)}
                      placeholder="e.g., Security Operations"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      System Role
                    </label>
                    <select
                      value={newUserRole}
                      onChange={(e) =>
                        setNewUserRole(e.target.value as UserRole)
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="Employee">Employee</option>
                      <option value="IT Staff">IT Staff</option>
                      <option value="Manager">Manager</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add New User
                  </button>
                </form>
              ) : (
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
                  Only <strong>Admin</strong> users can add or remove accounts or
                  modify role permissions. Use the 1-click Role Switcher in the
                  header to switch to <strong>Admin</strong>.
                </div>
              )}
            </div>

            {/* Directory Table */}
            <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-slate-200 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Organization Directory &amp; Access Roles
                </h2>
                <p className="text-xs text-slate-500">
                  Role-based access control (Admin, IT Staff, Employee)
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                      <th className="py-2.5 pr-3">Name</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Password</th>
                      <th className="py-2.5 px-3">Department</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {data.users.map((u) => {
                      const isCurrentSessionUser = currentUser?.id === u.id;
                      return (
                        <tr
                          key={u.id}
                          id={`search-user-${u.id}`}
                          className={
                            listFocus?.kind === "user" &&
                            listFocus.id === String(u.id)
                              ? "bg-indigo-50"
                              : "hover:bg-slate-50/80"
                          }
                        >
                          <td className="py-3 pr-3 font-medium text-slate-900">
                            <div className="flex items-center gap-2">
                              <span>{u.name}</span>
                              {isCurrentSessionUser && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                  You
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600 font-mono">
                            {u.email}
                          </td>
                          <td className="py-3 px-3 text-xs font-mono">
                            {isAdmin ? (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                                {u.password}
                              </span>
                            ) : (
                              <span className="text-slate-400">&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600">
                            {u.department}
                          </td>
                          <td className="py-3 px-3">
                            {isAdmin ? (
                              <select
                                value={u.role}
                                onChange={(e) =>
                                  handleUpdateUserRole(
                                    u.id,
                                    e.target.value as UserRole
                                  )
                                }
                                className="text-xs font-medium rounded-lg border border-slate-300 px-2.5 py-1 bg-white"
                              >
                                <option value="Admin">Admin</option>
                                <option value="IT Staff">IT Staff</option>
                                <option value="Manager">Manager</option>
                                <option value="Employee">Employee</option>
                              </select>
                            ) : (
                              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                                {u.role}
                              </span>
                            )}
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            {isAdmin ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteUser(u)}
                                disabled={isCurrentSessionUser}
                                title={
                                  isCurrentSessionUser
                                    ? "Cannot remove the currently logged-in user"
                                    : `Remove ${u.name}`
                                }
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">
                                Admin only
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
