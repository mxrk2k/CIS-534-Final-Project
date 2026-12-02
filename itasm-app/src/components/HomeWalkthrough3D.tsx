"use client";

import React, { useEffect, useState } from "react";
import {
  Sparkles,
  ShieldCheck,
  Monitor,
  KeyRound,
  Ticket as TicketIcon,
  ArrowRight,
  Layers,
  CheckCircle2,
  Cpu,
  Play,
  Compass,
  LogIn,
  UserPlus,
  Lock,
  Mail,
} from "lucide-react";
import type { DatabaseState, User, UserRole } from "@/lib/db";

export type WalkthroughTabTarget =
  | "dashboard"
  | "tickets"
  | "assets"
  | "licenses"
  | "users";

interface HomeWalkthrough3DProps {
  data: DatabaseState;
  currentRole: UserRole;
  currentUser?: User;
  onSelectTab: (tab: WalkthroughTabTarget) => void;
  onSwitchRole: (role: UserRole) => void;
  onAuthenticateUser: (user: User, isNewAccount?: boolean) => void;
  onNotify: (text: string, type?: "success" | "error") => void;
}

export default function HomeWalkthrough3D({
  data,
  currentUser,
  onSelectTab,
  onSwitchRole,
  onAuthenticateUser,
  onNotify,
}: HomeWalkthrough3DProps) {
  const [scrollY, setScrollY] = useState(0);
  const [mouseTilt, setMouseTilt] = useState({ x: 0, y: 0 });
  const [activePipelineStage, setActivePipelineStage] = useState<number>(1);

  // Home Page Login / Sign Up state
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupDept, setSignupDept] = useState("");
  const [signupRole, setSignupRole] = useState<UserRole>("Employee");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY || 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleHeroMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width - 0.5;
    const relY = (e.clientY - rect.top) / rect.height - 0.5;
    setMouseTilt({
      x: Number((-relY * 14).toFixed(2)),
      y: Number((relX * 16).toFixed(2)),
    });
  };

  const resetHeroTilt = () => setMouseTilt({ x: 0, y: 0 });

  const totalAssets = data.assets.length;
  const assignedAssets = data.assets.filter((a) => a.status === "Assigned").length;
  const totalSeats = data.licenses.reduce((s, l) => s + l.total_seats, 0);
  const usedSeats = data.licenses.reduce((s, l) => s + l.used_seats, 0);
  const openTickets = data.tickets.filter(
    (t) => t.status !== "Resolved" && t.status !== "Closed"
  ).length;

  // Compute dynamic 3D transform for scroll-revealed feature cards
  const getScrollCardTransform = (index: number) => {
    const targetOffset = 520 + index * 340;
    const delta = (scrollY - targetOffset) / 420;
    const clamped = Math.max(-1, Math.min(1, delta));
    const rotateX = Number((clamped * -8).toFixed(2));
    const rotateY = Number(((index % 2 === 0 ? 1 : -1) * clamped * 6).toFixed(2));
    const translateZ = Number(((1 - Math.abs(clamped) * 0.45) * 26).toFixed(1));
    return {
      transform: `perspective(1200px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(${translateZ}px)`,
      transformStyle: "preserve-3d" as const,
    };
  };

  const scrollToFeatures = () => {
    const el = document.getElementById("itasm-3d-features");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const handleHomeLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      onNotify("Please enter both email and password.", "error");
      return;
    }
    setAuthSubmitting(true);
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
      if (!res.ok) throw new Error(json.error || "Login failed");
      onAuthenticateUser(json.user, false);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Login failed", "error");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleHomeSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupName.trim() || !signupEmail.trim() || !signupPassword.trim()) {
      onNotify("Full name, email, and password are required to sign up.", "error");
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          name: signupName,
          email: signupEmail,
          password: signupPassword,
          department: signupDept || "General",
          role: signupRole,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Sign up failed");
      setSignupName("");
      setSignupEmail("");
      setSignupPassword("");
      setSignupDept("");
      onAuthenticateUser(json.user, true);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : "Sign up failed", "error");
    } finally {
      setAuthSubmitting(false);
    }
  };

  return (
    <div className="space-y-16 pb-16">
      {/* ================= HERO SECTION: 3D FLOATING COMMAND CENTER ================= */}
      <section className="app-hero relative rounded-3xl overflow-hidden text-white p-6 sm:p-10 lg:p-12 border border-slate-800 shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Hero Copy & CTA */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-400/15 border border-violet-300/30 text-violet-100 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>CIS 534 Interactive 3D Product Showcase</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              IT Asset &amp; Service Management{" "}
              <span className="hero-accent-text">
                Command Center
              </span>
            </h2>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Experience a unified platform combining Role-Based Access Control,
              Hardware Asset Lifecycle Tracking, Software License Seat Compliance,
              4-Stage Service Desk Workflows, and AI Ticket Auto-Triage.
            </p>

            {/* Live System Stats Badge */}
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                <div className="text-xs text-slate-400">Live Assets</div>
                <div className="text-xl font-bold text-white mt-0.5">
                  {totalAssets}{" "}
                  <span className="text-xs font-normal text-violet-200">
                    ({assignedAssets} active)
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                <div className="text-xs text-slate-400">License Seats</div>
                <div className="text-xl font-bold text-white mt-0.5">
                  {usedSeats}/{totalSeats}
                </div>
              </div>
              <div className="rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                <div className="text-xs text-slate-400">Active Queue</div>
                <div className="text-xl font-bold text-violet-100 mt-0.5">
                  {openTickets} Open
                </div>
              </div>
            </div>

            {/* Hero Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onSelectTab("dashboard")}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl font-semibold text-sm bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {currentUser
                  ? "Enter Live Workspace / Dashboard"
                  : "Sign in to enter the workspace"}
              </button>
              <button
                type="button"
                onClick={scrollToFeatures}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm bg-white/10 hover:bg-white/15 text-slate-100 border border-white/15 transition-all cursor-pointer"
              >
                <Compass className="w-4 h-4" />
                Explore 3D Features
              </button>
            </div>
          </div>

          {/* Right Interactive 3D Tilted Command Center Preview Card */}
          <div
            className="lg:col-span-6 perspective-1200"
            onMouseMove={handleHeroMouseMove}
            onMouseLeave={resetHeroTilt}
          >
            <div
              className="preserve-3d transition-transform duration-200 ease-out rounded-2xl bg-slate-900/90 border border-violet-300/25 p-5 shadow-2xl relative"
              style={{
                transform: `rotateX(${mouseTilt.x - Math.min(scrollY * 0.015, 8)}deg) rotateY(${mouseTilt.y + Math.min(scrollY * 0.01, 6)}deg)`,
              }}
            >
              {/* Top Floating Badge Layer (translateZ) */}
              <div
                className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4"
                style={{ transform: "translateZ(35px)" }}
              >
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-mono uppercase tracking-wider text-slate-300">
                    3D Interactive Telemetry Layer
                  </span>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded bg-violet-400/15 text-violet-100 border border-violet-300/30 font-mono">
                  {currentUser
                    ? `${currentUser.name} (${currentUser.role})`
                    : "Signed out"}
                </span>
              </div>

              {/* Elevated Inner 3D Cards */}
              <div
                className="grid grid-cols-2 gap-3 mb-4"
                style={{ transform: "translateZ(48px)" }}
              >
                <div className="rounded-xl bg-slate-800/90 border border-slate-700 p-3.5 shadow-lg">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>AI Triage Engine</span>
                    <Cpu className="w-4 h-4 text-indigo-400" />
                  </div>
                  <p className="text-sm font-semibold text-white mt-1.5">
                    Auto-Categorize Ready
                  </p>
                  <p className="text-[11px] text-indigo-300 mt-0.5">
                    GPT-4o-mini + Smart Fallback
                  </p>
                </div>

                <div className="rounded-xl bg-slate-800/90 border border-slate-700 p-3.5 shadow-lg">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Directory Users</span>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-sm font-semibold text-white mt-1.5">
                    {data.users.length} Active Accounts
                  </p>
                  <p className="text-[11px] text-emerald-300 mt-0.5">
                    Admin: Mark D Souza
                  </p>
                </div>
              </div>

              {/* Floating Live Ticket Preview Strip */}
              <div
                className="rounded-xl bg-gradient-to-r from-purple-950/90 to-violet-950/90 border border-violet-400/25 p-3.5 space-y-2"
                style={{ transform: "translateZ(60px)" }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-violet-100">
                    Latest AI-Triaged Incident
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-red-500/20 text-red-300 border border-red-400/30">
                    High Priority
                  </span>
                </div>
                <p className="text-xs text-slate-200 font-medium truncate">
                  #{data.tickets[0]?.id ?? 1} &middot;{" "}
                  {data.tickets[0]?.title ??
                    "Cannot connect to 5GHz Office WiFi"}
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-400">
                    Move cursor or scroll to tilt 3D layers
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTab("tickets")}
                    className="text-xs font-semibold text-violet-200 hover:text-violet-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {currentUser ? "Open Queue" : "Sign in to open"}{" "}
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOME PAGE LOGIN / SIGN UP ================= */}
      <section
        id="itasm-auth"
        className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl"
      >
        <div className="max-w-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Account Authentication &amp; Self-Service Sign Up
                </h3>
                <p className="text-xs text-slate-500">
                  Sign in with an existing account or register a new user directly
                </p>
              </div>
              <div className="inline-flex rounded-lg bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setAuthMode("login")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    authMode === "login"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("signup")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    authMode === "signup"
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Sign Up
                </button>
              </div>
            </div>

            {authMode === "login" ? (
              <form onSubmit={handleHomeLoginSubmit} className="space-y-3.5 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Corporate Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@company.com"
                      className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter password"
                      className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-4 h-4" />
                  {authSubmitting ? "Signing In..." : "Sign In & Enter Dashboard"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleHomeSignupSubmit} className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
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
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="samantha@company.com"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Password
                    </label>
                    <input
                      type="text"
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="e.g., sam123"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Department
                    </label>
                    <input
                      type="text"
                      value={signupDept}
                      onChange={(e) => setSignupDept(e.target.value)}
                      placeholder="Security Ops"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Role
                    </label>
                    <select
                      value={signupRole}
                      onChange={(e) => setSignupRole(e.target.value as UserRole)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="Employee">Employee</option>
                      <option value="IT Staff">IT Staff</option>
                      <option value="Manager">Manager</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                >
                  <UserPlus className="w-4 h-4" />
                  {authSubmitting
                    ? "Creating Account..."
                    : "Create Account & Sign In"}
                </button>
              </form>
            )}
        </div>
      </section>

      {/* ================= 5-FEATURE 3D WALKTHROUGH ================= */}
      <div id="itasm-3d-features" className="space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-2xl font-bold text-slate-900">
              Explore All 5 Core ITASM Modules
            </h3>
          </div>
        </div>

        {/* FEATURE 1: Role-Based Access Control (Admin, IT Staff, Employee) */}
        <div
          style={getScrollCardTransform(0)}
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl transition-transform duration-300 ease-out"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 border border-blue-200">
                <ShieldCheck className="w-4 h-4" />
                <span>Feature 01 &bull; Module 1</span>
              </div>
              <h4 className="text-xl font-bold text-slate-900">
                Role-Based Access Control (Admin, IT Staff, Manager, Employee)
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Permissions dynamically adapt across the workspace.{" "}
                <strong>Admin (Mark D Souza)</strong> can provision and remove
                users, assign roles, and manage all assets;{" "}
                <strong>IT Staff</strong> work assigned tickets and the unassigned
                open queue; <strong>Managers</strong> approve requests that are
                waiting; <strong>Employees</strong> see the tickets they
                submitted.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {currentUser &&
                  (["Admin", "IT Staff", "Manager", "Employee"] as UserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => onSwitchRole(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                        currentUser.role === r
                          ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                          : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
                      }`}
                    >
                      Switch Active Role: {r}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => onSelectTab("users")}
                  className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  {currentUser ? "Try This Module →" : "Sign in to try this"}
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2.5"
              style={{ transform: "translateZ(24px)" }}
            >
              <div className="text-xs font-semibold text-slate-500 uppercase">
                Live Directory Snapshot ({data.users.length} Users)
              </div>
              {data.users.slice(0, 3).map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between text-xs bg-white p-2.5 rounded-lg border border-slate-200"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {u.name}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FEATURE 2: Hardware Asset Lifecycle Tracking */}
        <div
          style={getScrollCardTransform(1)}
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl transition-transform duration-300 ease-out"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Monitor className="w-4 h-4" />
                <span>Feature 02 &bull; Module 2</span>
              </div>
              <h4 className="text-xl font-bold text-slate-900">
                Hardware Asset Lifecycle Tracking
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Track laptops, monitors, printers, and switches from acquisition
                to retirement. Check devices in or out to employees with
                automatic unassignment if a user account is removed.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {(["Available", "Assigned", "Maintenance", "Retired"] as const).map(
                  (st) => {
                    const count = data.assets.filter(
                      (a) => a.status === st
                    ).length;
                    return (
                      <span
                        key={st}
                        className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium border border-slate-200"
                      >
                        {st}: <strong>{count}</strong>
                      </span>
                    );
                  }
                )}
                <button
                  type="button"
                  onClick={() => onSelectTab("assets")}
                  className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  {currentUser ? "Try This Module →" : "Sign in to try this"}
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2"
              style={{ transform: "translateZ(24px)" }}
            >
              <div className="text-xs font-semibold text-slate-500 uppercase">
                Hardware Lifecycle States
              </div>
              {data.assets.slice(0, 3).map((asset) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between text-xs bg-white p-2.5 rounded-lg border border-slate-200"
                >
                  <div>
                    <span className="font-mono font-bold text-blue-600 mr-1.5">
                      {asset.asset_tag}
                    </span>
                    <span className="font-medium text-slate-900">
                      {asset.name}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                    {asset.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* FEATURE 3: Software License Seat Compliance */}
        <div
          style={getScrollCardTransform(2)}
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl transition-transform duration-300 ease-out"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                <KeyRound className="w-4 h-4" />
                <span>Feature 03 &bull; Module 3</span>
              </div>
              <h4 className="text-xl font-bold text-slate-900">
                Software License Seat Compliance
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Prevent over-deployment across enterprise subscriptions with
                real-time seat utilization bars (<code>used / total seats</code>
                ), expiration tracking, and 1-click seat allocation or
                reclamation.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Total Seat Utilization:{" "}
                  <strong>
                    {usedSeats} / {totalSeats} seats (
                    {totalSeats > 0
                      ? Math.round((usedSeats / totalSeats) * 100)
                      : 0}
                    %)
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTab("licenses")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  {currentUser ? "Try This Module →" : "Sign in to try this"}
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              style={{ transform: "translateZ(24px)" }}
            >
              {data.licenses.slice(0, 3).map((lic) => {
                const pct = Math.round((lic.used_seats / lic.total_seats) * 100);
                return (
                  <div key={lic.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {lic.software_name}
                      </span>
                      <span className="text-slate-500">
                        {lic.used_seats}/{lic.total_seats} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90 ? "bg-red-500" : "bg-indigo-600"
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

        {/* FEATURE 4: Service Desk & 4-Stage Ticket Workflow */}
        <div
          style={getScrollCardTransform(3)}
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl transition-transform duration-300 ease-out"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                <TicketIcon className="w-4 h-4" />
                <span>Feature 04 &bull; Module 4</span>
              </div>
              <h4 className="text-xl font-bold text-slate-900">
                Service Desk &amp; 4-Stage Ticket Workflow
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Structured lifecycle pipeline guiding every incident and service
                request from <strong>Open</strong> &rarr;{" "}
                <strong>In Progress</strong> &rarr; <strong>Resolved</strong>{" "}
                &rarr; <strong>Closed</strong>. Click any stage on the right to
                inspect the workflow transition.
              </p>
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => onSelectTab("tickets")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  {currentUser ? "Try This Module →" : "Sign in to try this"}
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3"
              style={{ transform: "translateZ(24px)" }}
            >
              <div className="text-xs font-semibold text-slate-500 uppercase">
                Interactive 4-Stage Pipeline
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["Open", "In Progress", "Resolved", "Closed"] as const).map(
                  (stage, idx) => {
                    const active = activePipelineStage === idx;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => setActivePipelineStage(idx)}
                        className={`p-2.5 rounded-lg text-xs font-semibold border text-center transition-all cursor-pointer ${
                          active
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <div className="text-[10px] opacity-75">
                          Stage {idx + 1}
                        </div>
                        <div className="mt-0.5">{stage}</div>
                      </button>
                    );
                  }
                )}
              </div>
              <p className="text-xs text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200">
                <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
                {activePipelineStage === 0 &&
                  "Open: Newly submitted ticket logged and awaiting triage assignment."}
                {activePipelineStage === 1 &&
                  "In Progress: IT Staff actively diagnosing hardware, network, or access issue."}
                {activePipelineStage === 2 &&
                  "Resolved: Fix verified and delivered to requesting employee."}
                {activePipelineStage === 3 &&
                  "Closed: Final audit trail recorded for SLA and compliance reporting."}
              </p>
            </div>
          </div>
        </div>

        {/* FEATURE 5: AI Auto-Categorize & Priority Engine */}
        <div
          style={getScrollCardTransform(4)}
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xl transition-transform duration-300 ease-out"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                <Sparkles className="w-4 h-4" />
                <span>Feature 05 &bull; Module 5</span>
              </div>
              <h4 className="text-xl font-bold text-slate-900">
                AI Auto-Categorize &amp; Priority Engine
              </h4>
              <p className="text-sm text-slate-600 leading-relaxed">
                Analyzes natural-language ticket descriptions and automatically
                classifies them into <strong>Hardware</strong>,{" "}
                <strong>Software</strong>, <strong>Network</strong>, or{" "}
                <strong>Access</strong> with intelligent priority scoring and
                deterministic offline keyword fallback.
              </p>
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onSelectTab("dashboard")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  {currentUser ? "Launch Live Dashboard" : "Sign in to open the dashboard"}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab("tickets")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                >
                  {currentUser ? "Try AI Triage →" : "Sign in to try AI triage"}
                </button>
              </div>
            </div>

            <div
              className="lg:col-span-5 rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-2.5"
              style={{ transform: "translateZ(24px)" }}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
                <span>AI Classification Sample</span>
                <span className="px-2 py-0.5 rounded bg-white text-indigo-700 border border-indigo-200 text-[10px]">
                  Instant Triage
                </span>
              </div>
              <div className="text-xs bg-white p-2.5 rounded-lg border border-indigo-100 text-slate-700">
                &ldquo;Laptop drops Corp-Secure-5G WiFi every 10 minutes near
                conference room B.&rdquo;
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-semibold">
                  Category: Network
                </span>
                <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-semibold">
                  Priority: High
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
