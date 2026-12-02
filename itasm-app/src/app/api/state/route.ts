import { NextResponse } from "next/server";
import { actorIdFrom, scopeTickets } from "@/lib/access";
import { readDb, resetAndSeedDb } from "@/lib/db";

export async function GET(request: Request) {
  const state = readDb();
  return NextResponse.json({
    ...state,
    tickets: scopeTickets(state, actorIdFrom(request)),
  });
}

export async function POST() {
  const state = resetAndSeedDb();
  return NextResponse.json(state);
}
