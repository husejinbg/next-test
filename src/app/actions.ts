"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_SECONDS, signSession, type Session } from "@/lib/auth";

// Demo accounts only. A real app would look up hashed passwords.
const USERS: Record<string, { password: string; role: Session["role"] }> = {
  admin: { password: "admin123", role: "admin" },
  viewer: { password: "viewer123", role: "viewer" },
};

/** Only allow paths on this site, so ?next= cannot send people elsewhere. */
function safePath(value: FormDataEntryValue | null) {
  const base = "http://internal";
  if (typeof value !== "string" || !value.startsWith("/") || !URL.canParse(value, base)) return "/";
  const url = new URL(value, base);
  return url.origin === base ? url.pathname + url.search : "/";
}

export async function login(_previous: string | null, form: FormData): Promise<string | null> {
  const username = String(form.get("username") ?? "").trim();
  const user = Object.hasOwn(USERS, username) ? USERS[username] : undefined;
  if (!user || user.password !== form.get("password")) return "Wrong username or password.";

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, await signSession(username, user.role), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  redirect(safePath(form.get("next")));
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}
