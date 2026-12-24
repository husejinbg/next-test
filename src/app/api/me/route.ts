import { withSession } from "@/lib/api";

export async function GET() {
  return withSession("read", ({ username, role }) => ({ username, role }));
}
