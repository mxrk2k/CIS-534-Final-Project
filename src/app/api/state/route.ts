import { NextResponse } from "next/server";
import { readDb, resetAndSeedDb, type User } from "@/lib/db";

function publicState(state: ReturnType<typeof readDb>) {
  return {
    ...state,
    users: state.users.map(({ password: _password, ...user }: User) => user),
  };
}

export async function GET() {
  return NextResponse.json(publicState(readDb()));
}

export async function POST() {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ITASM_ENABLE_DEMO_RESET !== "true"
  ) {
    return NextResponse.json(
      { error: "Demo reset is disabled in this environment." },
      { status: 403 }
    );
  }
  return NextResponse.json(publicState(resetAndSeedDb()));
}
