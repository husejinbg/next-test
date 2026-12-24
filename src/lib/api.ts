import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import type { Session } from "./auth";
import { isResource, type Resource } from "./schema";
import { getSession } from "./session";
import { StoreError } from "./store";

/**
 * Run a handler with a verified session and turn known errors into JSON.
 * Middleware checks the session too; handlers do not rely on that alone.
 */
export async function withSession(access: "read" | "write", handler: (session: Session) => unknown) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (access === "write" && session.role !== "admin") {
    return NextResponse.json({ error: "Your account is read-only" }, { status: 403 });
  }
  try {
    return NextResponse.json((await handler(session)) ?? { ok: true });
  } catch (error) {
    if (error instanceof StoreError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError) {
      const [issue] = error.issues;
      return NextResponse.json({ error: `${issue.path.join(".") || "body"}: ${issue.message}` }, { status: 400 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    throw error;
  }
}

export function parseResource(value: string): Resource {
  if (!isResource(value)) throw new StoreError(404, `Unknown resource ${value}`);
  return value;
}
