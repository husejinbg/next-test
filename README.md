# Stockroom

A small real-time inventory app on **Next.js 16**. It began on Next.js 15 to rehearse the upgrade.
The steps and findings are in [MIGRATION.md](MIGRATION.md).

## Run it

```bash
cp .env.example .env.local   # then set AUTH_SECRET
npm install
npm run dev                  # http://localhost:3000
```

For production: `npm run build && npm start`. Set `PORT` or `HOST` to change the address.
Production session cookies are `Secure`, so use HTTPS or `localhost`.

Demo accounts: `admin` / `admin123` (can edit) and `viewer` / `viewer123` (read-only).
Data lives in memory and resets when the server restarts.

Start the app with these scripts, not `next dev` or `next start`: those skip `server.ts`, so there is no `/ws`.

## How it works

| Part | Where |
| --- | --- |
| Custom HTTP server | `server.ts` |
| WebSocket endpoint `/ws` | `src/server/realtime.ts` |
| Proxy (formerly middleware): authentication and request logging | `src/proxy.ts` |
| Data and stock rules | `src/lib/store.ts` |
| REST API | `src/app/api/` |
| Live state in the browser | `src/components/realtime-provider.tsx` |
| Data grid (TanStack Table + shadcn/ui) | `src/components/data-grid.tsx` |

Every write goes through the API to the store, which emits a change event. The server sends it to all
open sockets, and each grid updates and highlights the row. A new connection gets a full snapshot first.

Three details depend on Next.js behaviour, so check them after an upgrade:

- **Shared state.** `server.ts` and the route handlers load separate copies of `store.ts` and share data
  through `globalThis`. This needs both to run in the same process.
- **Two upgrade listeners.** Next handles its own HMR socket and `realtime.ts` handles `/ws`. The proxy
  matcher leaves out `/ws`, because a proxy redirect would close the socket.
- **WebSocket authentication.** `proxy.ts` does not protect `/ws`. `realtime.ts` checks the origin and session.
