import type { NextRequest } from "next/server";
import { parseResource, withSession } from "@/lib/api";
import { create, list } from "@/lib/store";

type Context = { params: Promise<{ resource: string }> };

export async function GET(_request: NextRequest, { params }: Context) {
  const { resource } = await params;
  return withSession("read", () => list(parseResource(resource)));
}

export async function POST(request: NextRequest, { params }: Context) {
  const { resource } = await params;
  return withSession("write", async (session) =>
    create(parseResource(resource), await request.json(), session.username),
  );
}
