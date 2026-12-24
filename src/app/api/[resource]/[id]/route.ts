import type { NextRequest } from "next/server";
import { parseResource, withSession } from "@/lib/api";
import { get, remove, update } from "@/lib/store";

type Context = { params: Promise<{ resource: string; id: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  const { resource, id } = await params;
  return withSession("read", () => get(parseResource(resource), id));
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { resource, id } = await params;
  return withSession("write", async (session) =>
    update(parseResource(resource), id, await request.json(), session.username),
  );
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  const { resource, id } = await params;
  return withSession("write", (session) => remove(parseResource(resource), id, session.username));
}
