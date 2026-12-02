import { NextResponse } from "next/server";
import { readDb, writeDb, Asset, AssetStatus } from "@/lib/db";

export async function GET() {
  const state = readDb();
  return NextResponse.json({ assets: state.assets });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { asset_tag, name, category, status, assigned_user_id } = body as {
      asset_tag: string;
      name: string;
      category: string;
      status?: AssetStatus;
      assigned_user_id?: number | null;
    };

    if (!asset_tag?.trim() || !name?.trim() || !category?.trim()) {
      return NextResponse.json(
        { error: "Asset tag, name, and category are required." },
        { status: 400 }
      );
    }

    const state = readDb();
    const normalizedTag = asset_tag.trim().toUpperCase();
    if (state.assets.some((a) => a.asset_tag.toUpperCase() === normalizedTag)) {
      return NextResponse.json(
        { error: `Asset tag ${normalizedTag} already exists.` },
        { status: 400 }
      );
    }

    const resolvedStatus: AssetStatus =
      status || (assigned_user_id ? "Assigned" : "Available");
    const resolvedUser =
      resolvedStatus === "Assigned" && assigned_user_id
        ? Number(assigned_user_id)
        : null;

    const nextId =
      state.assets.reduce((max, a) => (a.id > max ? a.id : max), 0) + 1;

    const newAsset: Asset = {
      id: nextId,
      asset_tag: normalizedTag,
      name: name.trim(),
      category: category.trim(),
      status: resolvedStatus,
      assigned_user_id: resolvedUser,
    };

    state.assets.push(newAsset);
    const updated = writeDb(state);
    const enriched = updated.assets.find((a) => a.id === nextId);

    return NextResponse.json({ asset: enriched }, { status: 201 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to create asset";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, status, assigned_user_id } = body as {
      id: number;
      status?: AssetStatus;
      assigned_user_id?: number | null;
    };

    if (!id) {
      return NextResponse.json({ error: "Asset id is required." }, { status: 400 });
    }

    const state = readDb();
    const existing = state.assets.find((a) => a.id === Number(id));
    if (!existing) {
      return NextResponse.json({ error: "Asset not found." }, { status: 404 });
    }

    let nextStatus = status ?? existing.status;
    let nextUserId =
      assigned_user_id !== undefined ? assigned_user_id : existing.assigned_user_id;

    if (assigned_user_id !== undefined && assigned_user_id !== null && !status) {
      nextStatus = "Assigned";
    } else if (assigned_user_id === null && existing.status === "Assigned" && !status) {
      nextStatus = "Available";
    }

    if (nextStatus !== "Assigned") {
      nextUserId = null;
    }

    existing.status = nextStatus;
    existing.assigned_user_id = nextUserId ? Number(nextUserId) : null;

    const updated = writeDb(state);
    const enriched = updated.assets.find((a) => a.id === Number(id));

    return NextResponse.json({ asset: enriched });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update asset";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
