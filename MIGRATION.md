# Upgrading from Next.js 15 to Next.js 16

This guide takes a Next.js 15 project to Next.js 16 one step at a time. It combines the official documentation
with what happened when we upgraded this repository, a small app with a custom HTTP server, WebSockets and
authentication middleware.

| | Before | After |
| --- | --- | --- |
| Next.js | 15.5.31 | 16.5.3 |
| React | 19.1.0 | 19.3.1 |
| ESLint | 9 | 9.39.5 |
| Node.js | 24.13 | 24.13 |

Where you see **Tested here**, we ran it in this project. Everything else comes from the
[official upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16) and the documentation shipped
in `node_modules/next/dist/docs/`, and has not been tried in this repository.

## Contents

1. [The short version](#1-the-short-version)
2. [Will this affect my project?](#2-will-this-affect-my-project)
3. [Upgrade step by step](#3-upgrade-step-by-step)
4. [Breaking changes in detail](#4-breaking-changes-in-detail)
5. [Custom servers and WebSockets](#5-custom-servers-and-websockets)
6. [CI, Docker and deployment](#6-ci-docker-and-deployment)
7. [New features worth knowing](#7-new-features-worth-knowing)
8. [Changes in later 16.x releases](#8-changes-in-later-16x-releases)
9. [Troubleshooting](#9-troubleshooting)
10. [What changed in this repository](#10-what-changed-in-this-repository)
11. [Final checklist](#11-final-checklist)

---

## 1. The short version

If your project already awaits `params` and `cookies()`, has no custom webpack config and uses the ESLint CLI,
the upgrade is small:

```bash
git switch -c next-16
npx @next/codemod@latest upgrade latest --yes --skip-adoption
# fix eslint.config.mjs (step 5), then:
npx tsc --noEmit
npm run lint
npm run build
```

Three things take most of the time in larger projects:

- **Turbopack is now the default bundler.** `next build` fails if it finds a custom `webpack` config.
- **Synchronous request APIs are gone.** `params`, `searchParams`, `cookies()`, `headers()` and `draftMode()`
  must be awaited.
- **`middleware.ts` becomes `proxy.ts`**, which always runs on Node.js and not on the Edge runtime.

Leave Cache Components and the React Compiler for later. Both are optional, and adding them now makes it hard
to tell which change caused a problem.

## 2. Will this affect my project?

Run these searches from the project root. Each match points to the section you need.
They assume code in `src`, `app`, `pages`, `components` or `lib`; add your own folders.

```bash
DIRS=$(ls -d src app pages components lib 2>/dev/null)

# Custom webpack config, or plugins that add one (4.1)
grep -nE "webpack|withBundleAnalyzer|withPWA|withSentry|withMDX" next.config.*

# Middleware (4.3)
ls middleware.* src/middleware.* 2>/dev/null

# Possible synchronous request APIs (4.2). Review each match by hand.
grep -rnE "(cookies|headers|draftMode)\(\)" $DIRS | grep -v await
grep -rnE "(params|searchParams)\??: *\{" $DIRS

# Removed APIs (4.8)
grep -rnE "next/amp|useAmp|next/config|experimental_ppr|unstable_rootParams" $DIRS
grep -nE "serverRuntimeConfig|publicRuntimeConfig|eslint:|amp:|ppr|dynamicIO|useCache" next.config.*

# Caching calls that need a second argument (4.4)
grep -rnE "revalidateTag\(" $DIRS

# Images (4.5)
grep -rnE "next/legacy/image|quality=|priority" $DIRS
grep -nE "domains:" next.config.*

# Parallel routes, each of which may need a default file (4.6)
find $DIRS -type d -name "@*"

# Old lint command (4.7)
grep -rn "next lint" package.json .github 2>/dev/null
```

### Minimum versions

| Tool | Minimum | Note |
| --- | --- | --- |
| Node.js | 20.9 | Node.js 18 is no longer supported |
| TypeScript | 5.1 | |
| Chrome, Edge, Firefox | 111 | |
| Safari | 16.4 | |
| ESLint | 9 | Only if you use `eslint-config-next@16`; ESLint 10 needs 16.4 or later |

Check your visitors' browsers before you upgrade a public site.

## 3. Upgrade step by step

### Step 1: Record a baseline

Work out what "still works" means before you change anything.

1. Update to the latest 15.5 release and fix its deprecation warnings.
2. Run type checking, lint, tests and a production build, and save the output.
3. Note the pages and flows you will test by hand: sign in, sign out, forms, image-heavy pages, real-time features.
4. Commit everything, then create a branch: `git switch -c next-16`.

### Step 2: Run the codemod

```bash
npx @next/codemod@latest upgrade latest --yes --skip-adoption
```

It updates Next.js, React, their types and `eslint-config-next`, then changes your code:

- renames `middleware` to `proxy`
- removes the `unstable_` prefix from APIs that are now stable
- removes `experimental_ppr` exports

> **Use `--skip-adoption`.** With `--yes` alone, the tool also accepts an optional preparation step for Cache
> Components. **Tested here:** it added `export const instant = false` to all 9 of our pages and layouts, and the
> build then failed with `Route segment config "instant" requires nextConfig.cacheComponents to be enabled`.
> If you run it interactively, decline the Cache Components and Partial Prefetching steps.

> **Running it a second time does nothing.** The tool reads the installed version, so after the first run it
> reports that you are already on 16. To start again, restore your files with git and run `npm ci` first.

To upgrade without the codemod:

```bash
npm install next@latest react@latest react-dom@latest
npm install -D @types/react@latest @types/react-dom@latest eslint-config-next@latest
```

### Step 3: Review `package.json`

The codemod may add an `overrides` block that pins `@types/react` and `@types/react-dom`. It guards against
packages that pull in a different copy. If you keep it, update it together with the direct dependency.

**Tested here:** we removed the block, and `npm ls @types/react` still showed a single version.

### Step 4: Fix async request APIs

If you relied on the synchronous access that Next.js 15 still allowed, run:

```bash
npx @next/codemod@latest next-async-request-api .
```

Then search for comments and `UnsafeUnwrapped` casts it left behind and fix those by hand. See [4.2](#42-async-request-apis).

### Step 5: Fix the ESLint config

The upgrade does not change an existing `eslint.config.mjs`. If yours uses `FlatCompat`, which
`create-next-app` generated for Next.js 15, ESLint crashes with `Converting circular structure to JSON`
(**tested here**). Replace it:

```js
// eslint.config.mjs
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);
```

Then run `npm uninstall @eslint/eslintrc` if nothing else uses it.

### Step 6: Move to Turbopack, or opt out

If you have no custom webpack config, there is nothing to do. If you have one, choose:

- **Migrate it now.** See [4.1](#41-turbopack-is-the-default-bundler).
- **Keep webpack for now.** Change the scripts to `next dev --webpack` and `next build --webpack`. This is a good
  way to keep the framework upgrade and the bundler change in separate pull requests.

### Step 7: Build once and commit the config changes

```bash
npx next typegen   # generates route types, so tsc works before the first build
npx tsc --noEmit
npm run lint
npm run build
```

The first build edits `tsconfig.json`: it sets `jsx` to `react-jsx` and adds `.next/dev/types/**/*.ts` to `include`.
Commit both. It may also reformat the file; you can restore your formatting, and the next build leaves it alone
(**tested here**).

### Step 8: Test the running app

A successful build does not prove the upgrade worked. Test development **and** production mode:

- Sign in and out, open a protected page signed out, and call a protected API without a session.
- Open every dynamic route, such as `/orders/[id]`. A missed `await` can look like an ordinary 404 (see [4.2](#42-async-request-apis)).
- Check pages with images, custom fonts and global styles.
- Edit a file in development and confirm the page updates without a reload.
- If you have a custom server, work through [section 5](#5-custom-servers-and-websockets).

### Step 9: Roll out, and know how to go back

Deploy to a staging environment first. To roll back, redeploy the previous version from its own commit. Reverting
means restoring the source, `package.json` **and** the lockfile, followed by `npm ci` and a clean build. Do not
reuse a `.next` folder across major versions.

## 4. Breaking changes in detail

### 4.1 Turbopack is the default bundler

`next dev` and `next build` both use Turbopack. You can remove `--turbopack` from your scripts.

If `next.config` has a `webpack` function and no `turbopack` key, the build stops:

```text
ERROR: This build is using Turbopack, with a `webpack` config and no `turbopack` config.
```

A plugin can add that function without you noticing, so check wrappers such as bundle analyzers and PWA plugins too.

| Command | Effect |
| --- | --- |
| `next build` | Turbopack; fails on a custom webpack config |
| `next build --turbopack` | Turbopack; **ignores** the webpack config |
| `next build --webpack` | webpack, as before |

**Common replacements**

| webpack | Turbopack |
| --- | --- |
| `resolve.alias` | `paths` in `tsconfig.json`, or `turbopack.resolveAlias` |
| `resolve.fallback: { fs: false }` | Keep the import out of client code, or `resolveAlias: { fs: { browser: "./empty.ts" } }` |
| `resolve.extensions` | `turbopack.resolveExtensions` |
| `@svgr/webpack` | The same loader in `turbopack.rules` with `as: "*.js"` |
| `DefinePlugin` | `compiler.define` |
| `externals` | `serverExternalPackages` |
| `next-transpile-modules` | `transpilePackages` |
| `@next/bundle-analyzer` | `next analyze` |
| `ESLintWebpackPlugin` | A separate `eslint` script |

The [full webpack mapping](https://nextjs.org/docs/app/guides/migrating/turbopack) covers many more loaders and plugins.

```ts
// next.config.ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: { "*.svg": { loaders: ["@svgr/webpack"], as: "*.js" } },
  },
};

export default nextConfig;
```

**Other differences**

- `experimental.turbopack` moved to the top-level `turbopack` key.
- Sass imports no longer accept a leading `~`. Write `@import "bootstrap/..."`.
- `sassOptions.functions` is not supported.
- Files outside the project root are not resolved, which affects `npm link` and some monorepos. Set `turbopack.root`.
- CSS Modules are ordered by JavaScript import order, so check pages where two modules style the same element.

**Tested here:** a cold production build took about 5 seconds with Turbopack and 15 with webpack, both on Next.js 16.
This is one run of a small app, so measure your own.

### 4.2 Async request APIs

Next.js 15 allowed synchronous access with a warning. Next.js 16 removes it.

| API | Where |
| --- | --- |
| `cookies()`, `headers()`, `draftMode()` | Everywhere |
| `params` | `page`, `layout`, `route`, `default`, and the image and icon files |
| `searchParams` | `page` |

```tsx
// Before
export default function Page({ params }: { params: { id: string } }) {
  return <Order id={params.id} />;
}

// After
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Order id={id} />;
}
```

In a Client Component, which cannot be `async`, use React's `use`:

```tsx
"use client";
import { use } from "react";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Order id={id} />;
}
```

`npx next typegen` generates the global helpers `PageProps`, `LayoutProps` and `RouteContext`, so you do not have
to write these types yourself:

```tsx
export default async function Page({ params }: PageProps<"/orders/[id]">) {
  const { id } = await params;
}
```

> **A missed `await` can pass every check and still break the page.** **Tested here** with the old type,
> `params: { id: string }`, and no `await`:
>
> - `tsc` passed, even after `npx next typegen`, and so did the default Turbopack build. Only
>   `next build --webpack` reported the type error.
> - At run time `params.id` was `undefined`, so the lookup failed and the page returned a normal **404**.
>   The only clue was a message in the development log.
>
> Typing the props with `PageProps<"/orders/[id]">` makes `tsc` catch the missing `await`. Search for old types with the
> command in [section 2](#2-will-this-affect-my-project), and open every dynamic route.

**Generated images and sitemaps.** `params` and `id` are now promises in `opengraph-image`, `twitter-image`, `icon`
and `apple-icon`. `generateImageMetadata` still receives plain `params`. In `sitemap`, `id` is a promise that
resolves to a **string**, so convert it before doing arithmetic:

```ts
export default async function sitemap({ id }: { id: Promise<string> }) {
  const start = Number(await id) * 50_000;
}
```

### 4.3 `middleware` becomes `proxy`

```ts
// Before: middleware.ts
export function middleware(request: NextRequest) {}

// After: proxy.ts
export function proxy(request: NextRequest) {}
```

`config.matcher` works as before. Things to know:

- **The runtime is Node.js and cannot be changed.** Exporting `runtime` from `proxy.ts` fails the build.
- **`middleware.ts` still works, with a deprecation warning.** Keep it if you need the Edge runtime.
- **Do not keep both files.** The build fails if it finds `middleware.ts` and `proxy.ts`.
- **You can use Node.js APIs and packages** in `proxy.ts`. Edge workarounds may no longer be needed; we removed one.
- **Config names changed too.** For example, `skipMiddlewareUrlNormalize` is now `skipProxyUrlNormalize`. The codemod
  handles these.
- **Search beyond your code.** Log filters, dashboards and alerts may look for the word "middleware".

> **Do not rely on the proxy alone for security.** A matcher change can silently remove protection from a route, and
> Server Functions are only covered when the page that uses them is. Check the session again in route handlers and
> Server Functions.

### 4.4 Caching APIs

`revalidateTag` now takes a second argument. The old form is deprecated and is a TypeScript error.

```ts
revalidateTag("posts");         // Before
revalidateTag("posts", "max");  // After
```

This can change behaviour, not only the signature. The old form made the next request wait for fresh data.
With `"max"`, visitors may see the old data once while new data loads. Choose by what the user should see:

| You want | Use | Works in |
| --- | --- | --- |
| Slightly stale data is fine | `revalidateTag(tag, "max")` | Server Functions, route handlers |
| Users see their own change at once | `updateTag(tag)` | Server Actions only |
| Immediate expiry from a webhook | `revalidateTag(tag, { expire: 0 })` | Server Functions, route handlers |
| Refresh the current route without touching cached data | `refresh()` | Server Actions only |

`cacheLife` and `cacheTag` are stable. Remove the `unstable_` prefix; the codemod does this.

### 4.5 `next/image`

| Setting | Next.js 15 | Next.js 16 | What to do |
| --- | --- | --- | --- |
| `qualities` | Any | `[75]` | List every quality you use. Others snap to the nearest value |
| `minimumCacheTTL` | 60 seconds | 4 hours | Lower it if images change under the same URL |
| `imageSizes` | Includes `16` | No `16` | Add it back if you serve 16px images |
| `maximumRedirects` | Unlimited | 3 | Raise it if your image host redirects more often |
| Local IP addresses | Allowed | Blocked | `dangerouslyAllowLocalIP`, for private networks only |
| Local images with a query string | Allowed | Need `localPatterns` | Add `pathname` and `search` |

```ts
images: {
  qualities: [50, 75, 100],
  localPatterns: [{ pathname: "/assets/**", search: "?v=1" }],
  remotePatterns: [{ protocol: "https", hostname: "example.com" }],
}
```

- Direct requests to `/_next/image` with a quality that is not listed return `400`.
- If images on an internal network start returning `400`, the local IP rule is the likely cause. Understand the
  server-side request forgery risk before you turn it off.
- Deprecated: `images.domains` (use `remotePatterns`), `next/legacy/image` (use `next/image`) and the `priority` prop
  (use `preload`).

### 4.6 Parallel routes need `default` files

Every `@slot` needs a `default.tsx` for URLs it has no page for. Without one, the build fails.

```tsx
// app/@modal/default.tsx
export default function Default() {
  return null; // or call notFound()
}
```

**Tested here:** on 16.5.3 the error says `Parallel route slots cannot render the same URLs` and lists each missing
route. It also mentions `deprecated.looseRouteMatching: true` as a temporary way out. Adding the files is
the lasting fix.

After you add them, open the affected URLs directly and reload them, not only through links.

### 4.7 Linting

- `next lint` is gone. Use `eslint .`, or run `npx @next/codemod@latest next-lint-to-eslint-cli .`
- **`next build` no longer lints.** If CI relied on the build to catch lint errors, add a separate lint step.
- The `eslint` key in `next.config` is no longer supported.
- `eslint-config-next@16` includes `eslint-plugin-react-hooks` v7, whose stricter rules can report errors in code
  that has not changed. The most common is `react-hooks/set-state-in-effect`.

If there are too many errors to fix at once, lower that one rule to a warning and track the clean-up:

```js
{ rules: { "react-hooks/set-state-in-effect": "warn" } }
```

**Tested here:** we got two warnings and no errors. One says that the React Compiler would skip the component that
calls TanStack Table's `useReactTable`. The other flags `window.location.assign()`, which we use on purpose.

### 4.8 Removed features

| Removed | Use instead |
| --- | --- |
| `serverRuntimeConfig`, `publicRuntimeConfig`, `next/config` | Environment variables, with `NEXT_PUBLIC_` for the browser |
| AMP (`next/amp`, `amp` config) | No replacement |
| `experimental.ppr`, `experimental_ppr` | `cacheComponents`, which works differently |
| `experimental.dynamicIO`, `experimental.useCache` | `cacheComponents` |
| `unstable_rootParams` | `next/root-params` (16.3) |
| `devIndicators.appIsrStatus`, `buildActivity`, `buildActivityPosition` | Remove them |
| Size and First Load JS in the build output | Lighthouse or `next analyze` |

**Tested here:** unknown keys such as `serverRuntimeConfig` only produce a **warning**, so read the build output.
`experimental.ppr` stops the build.

`NEXT_PUBLIC_` values are fixed at build time. To read a server value at run time, call
`await connection()` from `next/server` before `process.env`.

If you use PPR on a Next.js 15 canary, the official advice is to stay on that canary until you plan a proper move to
Cache Components.

### 4.9 Behaviour changes that are easy to miss

- **Smooth scrolling.** Next.js no longer turns off `scroll-behavior: smooth` during page changes, so navigation may
  scroll visibly. For the old behaviour, add `data-scroll-behavior="smooth"` to `<html>`.
- **Separate development output.** `next dev` writes to `.next/dev`, so you can run it alongside a build. A lock
  stops two copies of the same command. Update scripts that read files from `.next`.
- **Config loading.** `process.argv.includes("dev")` is now `false` inside `next.config` during `next dev`. Check
  `NODE_ENV` or the config phase.
- **More prefetch requests.** Shared layouts are downloaded once, so there may be more requests but less data. Check
  rate limits and request-based alerts.
- **`sass-loader` is now v16**, which uses the modern Sass API.

## 5. Custom servers and WebSockets

The official upgrade guide says little about custom servers. We tested these points with `server.ts` in this repository.

**What kept working without changes:** `next({ dev, hostname, port, httpServer })`, `getRequestHandler()`,
our own `/ws` endpoint on the same port, hot reload next to it, and sharing data between the server and route handlers.

**What to check:**

1. **The bundler is chosen in code, not by a flag.** A custom server also defaults to Turbopack. To keep webpack:

   ```ts
   const app = next({ dev, hostname, port, httpServer: server, webpack: true });
   ```

   Then build with `next build --webpack` as well.

2. **Development ignores a webpack config without telling you.** `next build` stops with an error, but our custom
   server started normally and skipped the config. If something is missing only in development, look here first.

3. **The hot reload socket has moved** from `/_next/webpack-hmr` to `/_next/hmr`. Update any `upgrade` handler or
   reverse proxy rule, such as nginx, that names the old path. The safest handler names only its own path:

   ```ts
   server.on("upgrade", (req, socket, head) => {
     if (req.url?.split("?")[0] !== "/ws") return; // Next.js handles the rest
     // authenticate, then accept the connection
   });
   ```

4. **Keep your socket path out of the proxy matcher.** Next.js also looks at upgrade requests, and a redirect from
   `proxy.ts` would close the socket.

   ```ts
   matcher: ["/((?!_next/static|_next/image|favicon.ico|ws$).*)"]
   ```

5. **`proxy.ts` does not protect WebSockets.** Check the session and the `Origin` header in the upgrade handler.

6. **Shared memory depends on running in one process.** Our server and route handlers load separate copies of the
   same module and share data through `globalThis`. This still works in 16, but it is not a documented guarantee.
   With more than one instance, use something like Redis.

7. **Set response headers before calling `handle(req, res)`.** Headers added afterwards are dropped.

8. **`output: "standalone"` does not include a custom server.** The two cannot be combined.

## 6. CI, Docker and deployment

- [ ] Use Node.js 20.9 or later in CI, Docker images, `.nvmrc` and the hosting platform.
- [ ] Add a separate lint step, because `next build` no longer runs one.
- [ ] Run `npx next typegen` before `tsc` if CI checks types without building.
- [ ] Keep `.next/cache` between builds. Turbopack stores its build cache there. If you cannot, set
      `experimental.turbopackFileSystemCacheForBuild: false` so that it does not write a cache nobody reads.
- [ ] Replace scripts that read bundle sizes from the build output.
- [ ] Update proxy or firewall rules for the changed hot reload path, if you develop behind one.
- [ ] Check with your hosting provider that it supports your target 16.x version.

**Security:** on 15.5.31, `npm audit` reported two vulnerabilities through the `postcss` version bundled with
Next.js. After the upgrade to 16.5.3 it reported none (**tested here**, December 2026).

## 7. New features worth knowing

None of these are needed for the upgrade. Try them one at a time once 16 is stable in production.

### Cache Components

With `cacheComponents: true`, one page can combine a static shell, cached parts and live parts. You mark what to
cache with `"use cache"`, and wrap request-time content in `<Suspense>`:

```tsx
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";

async function Products() {
  "use cache";
  cacheLife("hours");
  cacheTag("products");
  return <ProductList items={await db.products.findMany()} />;
}

export default function Page() {
  return (
    <>
      <Products />
      <Suspense fallback={<p>Loading your cart…</p>}>
        <Cart /> {/* reads cookies */}
      </Suspense>
    </>
  );
}
```

Plan this as its own project:

- `dynamic`, `revalidate`, `fetchCache` and `dynamicParams` no longer work once it is on.
- Request data outside `<Suspense>` becomes a build error. **Tested here:** turning it on broke our build at once,
  because our main layout reads the session cookie.
- You can move route by route. `npx @next/codemod@latest cache-components-instant-false ./src/app` opts every route
  out, and you then remove `instant = false` from one route at a time.
- Since 16.3, also set `partialPrefetching`. Next.js warns if you leave it out.
- Next.js says both will be enabled everywhere in the next major version, so it is worth planning for.

See [Migrating to Cache Components](https://nextjs.org/docs/app/guides/migrating-to-cache-components).

### React Compiler

It memoizes components for you, so you need fewer `useMemo` and `useCallback` calls. Support is stable but off by default:

```bash
npm install -D babel-plugin-react-compiler
```

```ts
const nextConfig: NextConfig = { reactCompiler: true };
```

Builds get slower because it runs through Babel. A faster native version is available as
`experimental.turbopackRustReactCompiler` from 16.3. Fix the React Hooks lint warnings first; they show which components it will skip.

### React 19.2 and later

- **`<ViewTransition>`** animates elements between pages. From 16.3 it needs no config flag.
- **`useEffectEvent`** reads the latest props or state in an effect without re-running it.
- **`<Activity>`** hides part of the page while keeping its state.

### Tools and developer experience

- **Faster restarts.** Turbopack keeps its cache on disk for development and, from 16.3, for builds.
- **`next analyze`** shows what is in your bundles.
- **Clearer logs.** Each development request shows the time spent in Next.js, `proxy.ts` and your code.
- **`catchError`** (16.3) adds an error boundary anywhere in the tree, with a `retry()` function.
- **AI agent support.** The development server has an MCP endpoint, and the full documentation is installed in
  `node_modules/next/dist/docs/`. `next dev` also writes a block to `AGENTS.md`; set `agentRules: false` to stop
  that. With our custom server it did not create the file.

## 8. Changes in later 16.x releases

You will meet these if you go straight to the latest 16.x.

| Version | Change |
| --- | --- |
| 16.1 | Turbopack disk cache on by default in development; `next upgrade` command |
| 16.2 | `adapterPath` is stable; `transitionTypes` on `<Link>` |
| 16.3 | Disk cache on by default for builds; `partialPrefetching`; `catchError`, `instant` and `next/root-params`; `experimental.viewTransition` flag removed |
| 16.4 | ESLint 10 support; `ensureStatic`; `experimental.appNewScrollHandler` flag removed |
| 16.5 | Automatic Turbopack cache clean-up; more `prefetch` options on `<Link>`; `experimental.lockDistDir` flag removed |

## 9. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `This build is using Turbopack, with a webpack config` | Custom or plugin webpack config | [4.1](#41-turbopack-is-the-default-bundler), or `--webpack` |
| `Converting circular structure to JSON` from ESLint | `FlatCompat` with `eslint-config-next@16` | [Step 5](#step-5-fix-the-eslint-config) |
| `Route segment config "instant" requires nextConfig.cacheComponents` | Codemod run without `--skip-adoption` | Remove the `instant` exports, or start again with the flag |
| Codemod says you are already on the target version | Version 16 is installed from an earlier run | Restore files, run `npm ci`, run it again |
| `Both middleware file ... and proxy file ... are detected` | Both files exist | Delete `middleware.ts` |
| `Route segment config is not allowed in Proxy file` | `runtime` exported from `proxy.ts` | Remove it, or stay on `middleware.ts` for Edge |
| `params is a Promise and must be unwrapped` | Missing `await` | [4.2](#42-async-request-apis) |
| Dynamic pages return 404 for records that exist | Often also a missing `await params` | Check the development log |
| `Parallel route slots cannot render the same URLs` | Missing `default.tsx` | [4.6](#46-parallel-routes-need-default-files) |
| `experimental.ppr has been merged into cacheComponents` | Removed option | [4.8](#48-removed-features) |
| `/_next/image` returns 400 | Quality, query string or local IP rule | [4.5](#45-nextimage) |
| Hot reload fails behind a proxy or custom server | Socket path changed to `/_next/hmr` | [Section 5](#5-custom-servers-and-websockets) |
| `Module not found: Can't resolve 'fs'` | Server code imported in the browser | [4.1](#41-turbopack-is-the-default-bundler) |

## 10. What changed in this repository

Run `git diff main next-16` to see every change.

| File | Change | Made by |
| --- | --- | --- |
| `package.json`, `package-lock.json` | New versions; removed `overrides` and `@eslint/eslintrc` | Codemod, then by hand |
| `src/middleware.ts` → `src/proxy.ts` | File and function renamed; log label changed | Codemod, then by hand |
| `eslint.config.mjs` | Rewritten without `FlatCompat` | By hand |
| `tsconfig.json` | `jsx` and `include` | First build |
| `src/lib/auth.ts` | Removed an import workaround for the Edge runtime | By hand |
| `src/components/realtime-provider.tsx` | Explained and silenced one new lint warning | By hand |
| `src/lib/api.ts`, `src/server/realtime.ts`, `README.md` | Wording | By hand |

`server.ts` and the pages did not change. The pages already awaited `params` and `searchParams`.

After the upgrade, type checking, lint and the production build passed, with one lint warning left on purpose. The
browser tests we used on Next.js 15 also passed in development and production. They cover signing in and out,
permissions, live updates between two users, stock rules and hot reload.

This app does not use `next/image`, `revalidateTag`, Sass, parallel routes or a webpack config, so it did not
exercise those changes beyond the small experiments marked **Tested here**.

## 11. Final checklist

**Before**

- [ ] Node.js, TypeScript and browser requirements are met
- [ ] The baseline is recorded and the work is on its own branch

**Code**

- [ ] All `params`, `searchParams`, `cookies()`, `headers()` and `draftMode()` calls are awaited
- [ ] No props use the old synchronous `params` or `searchParams` types; a green build does not prove this
- [ ] No `UnsafeUnwrapped` casts or codemod comments are left
- [ ] `middleware.ts` is now `proxy.ts`, or kept on purpose for the Edge runtime
- [ ] `revalidateTag` calls have a second argument chosen for the behaviour you want
- [ ] Every parallel route slot has a `default` file
- [ ] Image qualities, query strings and hosts are configured
- [ ] No removed options remain, and the build prints no config warnings

**Tooling**

- [ ] Development and production use the same bundler, custom server included
- [ ] Lint runs as its own step in CI
- [ ] `.next/cache` is kept between builds

**Verification**

- [ ] Types, lint, tests and the production build pass
- [ ] The main flows work in development and production
- [ ] WebSockets and hot reload work, if you use a custom server
- [ ] The rollback has been tried on staging

## Further reading

- [Official version 16 upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16)
- [Codemods](https://nextjs.org/docs/app/guides/upgrading/codemods)
- [Moving from webpack to Turbopack](https://nextjs.org/docs/app/guides/migrating/turbopack)
- [Proxy file reference](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)
- [Migrating to Cache Components](https://nextjs.org/docs/app/guides/migrating-to-cache-components)
