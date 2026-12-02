import { NextResponse } from "next/server";
import { readDb, writeDb, deleteUser, User, UserRole } from "@/lib/db";

export async function GET() {
  const state = readDb();
  return NextResponse.json({ users: state.users });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, name, email, password, role, department, actorRole } =
      body as {
        action?: "login" | "signup" | "create";
        name?: string;
        email?: string;
        password?: string;
        role?: UserRole;
        department?: string;
        actorRole?: UserRole;
      };

    const state = readDb();
    const normalizedEmail = (email || "").trim().toLowerCase();

    // Handle Login action
    if (action === "login") {
      if (!normalizedEmail || !password) {
        return NextResponse.json(
          { error: "Email and password are required." },
          { status: 400 }
        );
      }

      const matchedUser = state.users.find(
        (u) =>
          u.email.toLowerCase() === normalizedEmail &&
          (u.password || "") === password
      );

      if (!matchedUser) {
        return NextResponse.json(
          { error: "Invalid email or password. Please check the credentials table." },
          { status: 401 }
        );
      }

      return NextResponse.json({ user: matchedUser }, { status: 200 });
    }

    // Handle Admin Create or Self-Service Sign Up
    if (action !== "signup" && actorRole && actorRole !== "Admin") {
      return NextResponse.json(
        { error: "Only Admin users can add new users from the directory." },
        { status: 403 }
      );
    }

    const finalRole: UserRole = role || "Employee";
    if (!name?.trim() || !normalizedEmail || !finalRole) {
      return NextResponse.json(
        { error: "Name, email, and role are required." },
        { status: 400 }
      );
    }

    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      return NextResponse.json(
        { error: "A user with that email already exists." },
        { status: 400 }
      );
    }

    const nextId =
      state.users.reduce((max, u) => (u.id > max ? u.id : max), 0) + 1;
    const newUser: User = {
      id: nextId,
      name: name.trim(),
      email: normalizedEmail,
      password: password?.trim() || "welcome123",
      role: finalRole,
      department: department?.trim() || "General",
    };

    state.users.push(newUser);
    writeDb(state);

    return NextResponse.json({ user: newUser }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process user request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, role, department, password, actorRole } = body as {
      id: number;
      role?: UserRole;
      department?: string;
      password?: string;
      actorRole?: UserRole;
    };

    if (actorRole && actorRole !== "Admin") {
      return NextResponse.json(
        { error: "Only Admin users can change user roles." },
        { status: 403 }
      );
    }

    if (!id) {
      return NextResponse.json({ error: "User id is required." }, { status: 400 });
    }

    const state = readDb();
    const user = state.users.find((u) => u.id === Number(id));
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    if (role) {
      user.role = role;
    }
    if (department !== undefined) {
      user.department = department;
    }
    if (password !== undefined && password.trim()) {
      user.password = password.trim();
    }

    writeDb(state);
    return NextResponse.json({ user });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update user";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const url = new URL(request.url);
    let body: { id?: string | number; actorRole?: UserRole } = {};
    try {
      body = await request.json();
    } catch {
      // Request may pass parameters via query string instead of JSON body
    }

    const rawId = url.searchParams.get("id") ?? body.id;
    const actorRole =
      (url.searchParams.get("actorRole") as UserRole | null) ??
      body.actorRole ??
      "Admin";

    if (actorRole !== "Admin") {
      return NextResponse.json(
        { error: "Only Admin users can remove users." },
        { status: 403 }
      );
    }

    if (rawId === undefined || rawId === null || String(rawId).trim() === "") {
      return NextResponse.json(
        { error: "User id is required." },
        { status: 400 }
      );
    }

    const { deleted, state } = deleteUser(String(rawId));
    if (!deleted) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      deletedUser: deleted,
      users: state.users,
      assets: state.assets,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to delete user";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
