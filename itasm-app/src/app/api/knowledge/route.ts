import { NextResponse } from "next/server";
import { formatTimestamp, readDb, writeDb } from "@/lib/db";
import { KNOWLEDGE_ARTICLES } from "@/lib/knowledge";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, articleId, requestId, actorId, title, body: articleBody } =
      body as {
        action?: "request" | "approve" | "save";
        articleId?: string;
        requestId?: number;
        actorId?: number;
        title?: string;
        body?: string;
      };

    const state = readDb();
    const actor = state.users.find((user) => user.id === Number(actorId));
    if (!actor) {
      return NextResponse.json({ error: "Sign in to change a knowledge article." }, { status: 401 });
    }

    if (!Array.isArray(state.knowledgeRequests)) state.knowledgeRequests = [];
    if (!Array.isArray(state.knowledgeRevisions)) state.knowledgeRevisions = [];

    if (action === "request") {
      if (!articleId || !KNOWLEDGE_ARTICLES.some((article) => article.id === articleId)) {
        return NextResponse.json({ error: "Article not found." }, { status: 404 });
      }
      if (actor.role === "Admin") {
        return NextResponse.json(
          { error: "Admins can edit an article without a request." },
          { status: 400 }
        );
      }
      const existing = state.knowledgeRequests.find(
        (item) => item.articleId === articleId && item.userId === actor.id
      );
      if (existing) {
        return NextResponse.json({ request: existing });
      }
      const nextId =
        state.knowledgeRequests.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1;
      const created = {
        id: nextId,
        articleId,
        userId: actor.id,
        userName: actor.name,
        status: "Pending" as const,
        requestedAt: formatTimestamp(),
      };
      state.knowledgeRequests.push(created);
      writeDb(state);
      return NextResponse.json({ request: created }, { status: 201 });
    }

    if (action === "approve") {
      if (actor.role !== "Admin") {
        return NextResponse.json(
          { error: "Only an admin can approve edit access." },
          { status: 403 }
        );
      }
      const target = state.knowledgeRequests.find((item) => item.id === Number(requestId));
      if (!target) {
        return NextResponse.json({ error: "Edit request not found." }, { status: 404 });
      }
      target.status = "Approved";
      writeDb(state);
      return NextResponse.json({ request: target });
    }

    if (action === "save") {
      if (!articleId || !KNOWLEDGE_ARTICLES.some((article) => article.id === articleId)) {
        return NextResponse.json({ error: "Article not found." }, { status: 404 });
      }
      const nextTitle = title?.trim() ?? "";
      const nextBody = articleBody?.trim() ?? "";
      if (!nextTitle || !nextBody) {
        return NextResponse.json(
          { error: "Title and article text are required." },
          { status: 400 }
        );
      }
      const allowed =
        actor.role === "Admin" ||
        state.knowledgeRequests.some(
          (item) =>
            item.articleId === articleId &&
            item.userId === actor.id &&
            item.status === "Approved"
        );
      if (!allowed) {
        return NextResponse.json(
          { error: "Edit access has to be approved by an admin first." },
          { status: 403 }
        );
      }
      const revision = {
        articleId,
        title: nextTitle,
        body: nextBody,
        updatedAt: formatTimestamp(),
      };
      const index = state.knowledgeRevisions.findIndex((item) => item.articleId === articleId);
      if (index >= 0) state.knowledgeRevisions[index] = revision;
      else state.knowledgeRevisions.push(revision);
      writeDb(state);
      return NextResponse.json({ revision });
    }

    return NextResponse.json({ error: "Unknown knowledge action." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to update the article";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
