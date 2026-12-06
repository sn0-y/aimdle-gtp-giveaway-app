<p align="center">
  <img src=".github/assets/header.png" alt="sn0-y · Game Test Pilot × aimdle" width="100%">
</p>

# aimdle-gtp-giveaway-app

The winner draw for the **Game Test Pilot × aimdle $2,000 FPS Aim Challenge**. Staff sign in with Discord, load the eligible check-in entrants, and pick the 20 winners live as a series of minecart races, built to be screen-shared.

## How the draw works

| Step         | What happens                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Sign in   | Discord login. Only members of the configured staff server get in.                                                                                  |
| 2. Entrants  | Paste a list or upload a CSV (`username, discord_id, days`). Repeated rows for one person are added up, so a one-row-per-check-in export works too. |
| 3. Shortlist | The pool is cut to 40, weighted by check-ins: one ticket per day checked in.                                                                        |
| 4. Heats     | 5 minecart heats. The top 4 of each heat win, 20 in total.                                                                                          |
| 5. Results   | Copy the list as Discord mentions, or download a CSV.                                                                                               |

Each heat has a countdown, race phases, a live order board, commentary, skill pop-ups and a slow-motion photo finish. Every cart has a colour and a racing personality (Front runner, Closer, Stalker, Steady or Wildcard) that shapes how it moves.

**Fairness.** The shortlist and every finishing order are picked with `crypto.getRandomValues` before anything moves on screen. The shortlist is a weighted draw without replacement (Efraimidis–Spirakis): like pulling tickets from a hat, one ticket per check-in day, until 40 different people are out. Inside the 40, everyone has the same 50% chance in their heat. Personalities only change how a cart reaches its spot, never which spot it gets. If a winner turns out to be ineligible, **Not eligible** passes the spot to the next cart that finished in the same heat.

**Privacy.** The draw runs entirely in the browser and nothing about it is stored. The server only handles sign-in.

## Stack

Created with [Better-T-Stack](https://better-t-stack.dev).

| Part     | Choice                                                     |
| -------- | ---------------------------------------------------------- |
| Frontend | React with TanStack Router (`apps/web`)                    |
| Backend  | Elysia on Bun (`apps/server`)                              |
| API      | oRPC (`packages/api`)                                      |
| Auth     | Better Auth, Discord provider (`packages/auth`)            |
| Database | SQLite with Drizzle, sign-in sessions only (`packages/db`) |
| Tooling  | Turborepo, Biome, varlock                                  |

```
apps/
  server/       Elysia server: auth routes, oRPC, migrations on start
  web/          The draw UI
    src/draw/   engine.ts (randomness and race maths), draw-app.tsx, race-view.tsx
packages/
  api/          oRPC router
  auth/         Better Auth config and the staff-server check
  db/           Drizzle schema and migrations
```

## Discord application

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Under **OAuth2 → Redirects**, add `<API_URL>/api/auth/callback/discord`.
3. Copy the client ID and client secret.

Sign-in requests only the `identify` and `guilds.members.read` scopes. Anyone who isn't a member of `STAFF_GUILD_ID` is refused before an account is created, and the error says only "Unauthorized".

## Configuration

| Variable                | Where  | Description                                       |
| ----------------------- | ------ | ------------------------------------------------- |
| `BETTER_AUTH_SECRET`    | server | 32+ random characters (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL`       | server | Public URL of the server                          |
| `CORS_ORIGIN`           | server | Public URL of the web app                         |
| `DATABASE_URL`          | server | SQLite file, e.g. `file:../../.data/local.db`     |
| `DISCORD_CLIENT_ID`     | server | Discord application client ID                     |
| `DISCORD_CLIENT_SECRET` | server | Discord application client secret                 |
| `STAFF_GUILD_ID`        | server | Discord server whose members may sign in          |
| `VITE_SERVER_URL`       | web    | Public URL of the server (baked in at build time) |

The variables are declared in `apps/*/.env.schema` and checked on startup.

## Local development

```bash
bun install
```

Create `apps/server/.env` and `apps/web/.env` with the variables above. Locally, use `http://localhost:3000` for the server and `http://localhost:3001` for the web app. Then:

```bash
bun run dev
```

Web runs at <http://localhost:3001> and the server at <http://localhost:3000>. The server applies database migrations when it starts.

## Deploying on Dokploy

1. Create a **Docker Compose** service from this repository, with compose path `docker-compose.yml`.
2. Set the environment:

   ```
   WEB_URL=https://aimdle-draw.gtp.sn0-y.moe
   API_URL=https://api.aimdle-draw.gtp.sn0-y.moe
   BETTER_AUTH_SECRET=...
   DISCORD_CLIENT_ID=...
   DISCORD_CLIENT_SECRET=...
   STAFF_GUILD_ID=...
   ```

3. Add the domains, both with HTTPS:
   - `web` service, port 80 → `WEB_URL`
   - `server` service, port 3000 → `API_URL`
4. Add `<API_URL>/api/auth/callback/discord` to the Discord application's redirects, then deploy.

Keep both domains under the same parent domain so the sign-in cookie stays first-party. `API_URL` is built into the web app, so redeploy after changing it. Sign-in sessions are kept in the `auth-data` volume.

## Scripts

| Command               | Does                                                       |
| --------------------- | ---------------------------------------------------------- |
| `bun run dev`         | Web and server in watch mode                               |
| `bun run build`       | Production build                                           |
| `bun run check-types` | Type check every package                                   |
| `bun run check`       | Biome lint and format                                      |
| `bun run db:generate` | New migration after a schema change (run in `packages/db`) |
