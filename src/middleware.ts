import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const requestId = crypto.randomUUID();
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  const finish = (response: NextResponse, outcome: string) => {
    response.headers.set("x-request-id", requestId);
    console.log(
      `[middleware] ${new Date().toISOString()} ${request.method} ${pathname} ` +
        `user=${session?.username ?? "-"} ${outcome} id=${requestId.slice(0, 8)}`,
    );
    return response;
  };

  if (pathname === "/login") {
    return session && request.method === "GET"
      ? finish(NextResponse.redirect(new URL("/", request.url)), "redirect:/")
      : finish(NextResponse.next(), "public");
  }

  const isApi = pathname.startsWith("/api/");
  if (!session) {
    if (isApi) return finish(NextResponse.json({ error: "Not signed in" }, { status: 401 }), "denied:401");
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return finish(NextResponse.redirect(login), "redirect:/login");
  }

  if (isApi && request.method !== "GET" && session.role !== "admin") {
    return finish(NextResponse.json({ error: "Your account is read-only" }, { status: 403 }), "denied:403");
  }

  return finish(NextResponse.next(), "allowed");
}

export const config = {
  // `ws` must stay excluded: Next also sees upgrade requests, and a middleware
  // redirect would close the socket. server.ts authenticates /ws itself.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|ws$).*)"],
};
