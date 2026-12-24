import type { IncomingMessage, Server } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { SESSION_COOKIE, verifySession } from "../lib/auth";
import type { ServerMessage } from "../lib/schema";
import { onChange, snapshot } from "../lib/store";

const HEARTBEAT_MS = 30_000;
export const SESSION_EXPIRED = 4401;

function readCookie(req: IncomingMessage, name: string) {
  for (const part of req.headers.cookie?.split(";") ?? []) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=");
  }
}

/** Browsers do not apply CORS to WebSockets, so other sites must be refused here. */
function isSameOrigin(req: IncomingMessage) {
  const { origin, host } = req.headers;
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

export function attachRealtime(server: Server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const alive = new WeakSet<WebSocket>();
  const send = (socket: WebSocket, message: ServerMessage) => socket.send(JSON.stringify(message));

  server.on("upgrade", async (req, socket, head) => {
    // Every other path, such as /_next/webpack-hmr, belongs to Next.
    if (req.url?.split("?")[0] !== "/ws") return;

    const reject = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    socket.on("error", () => socket.destroy());
    try {
      if (!isSameOrigin(req)) return reject("403 Forbidden");
      const session = await verifySession(readCookie(req, SESSION_COOKIE));
      if (!session) return reject("401 Unauthorized");

      wss.handleUpgrade(req, socket, head, (ws) => {
        console.log(`[ws] ${session.username} connected (${wss.clients.size} open)`);
        alive.add(ws);
        const expiry = setTimeout(() => ws.close(SESSION_EXPIRED, "Session expired"), session.expiresAt - Date.now());
        ws.on("pong", () => alive.add(ws));
        ws.on("error", (error) => console.error("[ws]", error.message));
        ws.on("close", () => {
          clearTimeout(expiry);
          console.log(`[ws] ${session.username} disconnected (${wss.clients.size} open)`);
        });
        // A full snapshot on every connect also covers changes missed while offline.
        send(ws, { type: "snapshot", ...snapshot() });
      });
    } catch (error) {
      console.error("[ws] upgrade failed", error);
      reject("500 Internal Server Error");
    }
  });

  onChange((event) => {
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) send(client, { type: "change", event });
    }
  });

  const heartbeat = setInterval(() => {
    for (const client of wss.clients) {
      if (!alive.has(client)) {
        client.terminate();
        continue;
      }
      alive.delete(client);
      client.ping();
    }
  }, HEARTBEAT_MS);
  server.on("close", () => clearInterval(heartbeat));
}
