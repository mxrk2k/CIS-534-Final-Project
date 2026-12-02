import { NextResponse } from "next/server";
import { categorizeTicketAI } from "@/lib/ai-categorizer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title = "", description = "" } = body as {
      title?: string;
      description?: string;
    };

    if (!title.trim() && !description.trim()) {
      return NextResponse.json(
        { error: "Provide a ticket title or description to analyze." },
        { status: 400 }
      );
    }

    const result = await categorizeTicketAI(title, description);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "AI categorization failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
