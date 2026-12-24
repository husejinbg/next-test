import { createServer } from "node:http";
import next from "next";
import { attachRealtime } from "./src/server/realtime";

const dev = process.env.NODE_ENV !== "production";
// Like `next start`, listen on every interface unless HOST narrows it down.
const host = process.env.HOST;
const hostname = host ?? "localhost";
const port = Number(process.env.PORT ?? 3000);

async function main() {
  const server = createServer((req, res) => handle(req, res));
  // Passing httpServer lets Next attach its own upgrade listener for HMR.
  const app = next({ dev, hostname, port, httpServer: server });
  const handle = app.getRequestHandler();
  await app.prepare();

  attachRealtime(server);

  server.once("error", (error) => {
    console.error(error);
    process.exit(1);
  });
  server.listen({ port, host }, () => {
    console.log(`> Ready on http://${hostname}:${port} (${dev ? "development" : "production"})`);
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
