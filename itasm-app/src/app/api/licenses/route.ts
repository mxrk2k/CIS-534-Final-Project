import { NextResponse } from "next/server";
import { readDb, writeDb, License } from "@/lib/db";

export async function GET() {
  const state = readDb();
  return NextResponse.json({ licenses: state.licenses });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { software_name, vendor, total_seats, used_seats, expiration_date } =
      body as {
        software_name: string;
        vendor: string;
        total_seats: number;
        used_seats?: number;
        expiration_date: string;
      };

    if (
      !software_name?.trim() ||
      !vendor?.trim() ||
      !total_seats ||
      !expiration_date
    ) {
      return NextResponse.json(
        { error: "Software name, vendor, total seats, and expiration date are required." },
        { status: 400 }
      );
    }

    const total = Math.max(1, Number(total_seats));
    const used = Math.min(total, Math.max(0, Number(used_seats ?? 0)));

    const state = readDb();
    const nextId =
      state.licenses.reduce((max, l) => (l.id > max ? l.id : max), 0) + 1;

    const newLicense: License = {
      id: nextId,
      software_name: software_name.trim(),
      vendor: vendor.trim(),
      total_seats: total,
      used_seats: used,
      expiration_date,
    };

    state.licenses.push(newLicense);
    writeDb(state);

    return NextResponse.json({ license: newLicense }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create license";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, delta, used_seats, total_seats } = body as {
      id: number;
      delta?: number;
      used_seats?: number;
      total_seats?: number;
    };

    if (!id) {
      return NextResponse.json({ error: "License id is required." }, { status: 400 });
    }

    const state = readDb();
    const existing = state.licenses.find((l) => l.id === Number(id));
    if (!existing) {
      return NextResponse.json({ error: "License not found." }, { status: 404 });
    }

    const nextTotal =
      total_seats !== undefined ? Math.max(1, Number(total_seats)) : existing.total_seats;
    let nextUsed = existing.used_seats;

    if (typeof delta === "number") {
      nextUsed = Math.min(nextTotal, Math.max(0, existing.used_seats + delta));
    } else if (typeof used_seats === "number") {
      nextUsed = Math.min(nextTotal, Math.max(0, used_seats));
    }

    existing.total_seats = nextTotal;
    existing.used_seats = nextUsed;

    writeDb(state);
    return NextResponse.json({ license: existing });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update license";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
