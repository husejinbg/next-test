import { withSession } from "@/lib/api";
import { simulate } from "@/lib/store";

export async function POST() {
  return withSession("write", () => simulate());
}
