// Subpath imports keep the unused JWE code out of the Edge bundle.
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

// Used by middleware (Edge runtime), route handlers and server.ts, so it relies
// only on jose / Web Crypto and does not import next/headers.

export const SESSION_COOKIE = "session";
export const SESSION_SECONDS = 8 * 60 * 60;

export type Session = { username: string; role: "admin" | "viewer"; expiresAt: number };

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters (see .env.example)");
  }
  return new TextEncoder().encode(value);
}

export function signSession(username: string, role: Session["role"]) {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(username)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secret());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  const key = secret(); // Outside the try: a missing secret is a setup error, not a bad token.
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (!payload.sub || !payload.exp) return null;
    return {
      username: payload.sub,
      role: payload.role === "admin" ? "admin" : "viewer",
      expiresAt: payload.exp * 1000,
    };
  } catch {
    return null;
  }
}
