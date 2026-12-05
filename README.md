# aimdle-draw

Giveaway draw for the Game Test Pilot × Aimdle FPS Aim Challenge. Staff sign in with Discord, paste or upload the eligible entrants, and run the draw as minecart races:

- More than 100 entrants: a random shortlist of 40, then 5 heats of 8.
- 100 or fewer: straight to 5 heats.
- The top 4 of each heat win (20 winners).

Every result is picked with `crypto.getRandomValues` before a race starts; the race only plays it out. The draw runs entirely in the browser and is not stored. The server only handles Discord sign-in.

Built with [Better-T-Stack](https://better-t-stack.dev): TanStack Router, Elysia on Bun, oRPC, Drizzle with SQLite, Better Auth, Biome and Turborepo.

## Discord application

1. Create an application at <https://discord.com/developers/applications>.
2. OAuth2 → Redirects: add `<API_URL>/api/auth/callback/discord`
   (local: `http://localhost:3000/api/auth/callback/discord`).
3. Copy the client ID and client secret.

Sign-in asks for `identify` and `guilds.members.read` only. Anyone who is not a member of `STAFF_GUILD_ID` is refused at sign-in.

## Local development

```bash
bun install
```

`apps/server/.env`:

```
BETTER_AUTH_SECRET=<32+ random characters>
BETTER_AUTH_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3001
DATABASE_URL=file:../../.data/local.db
DISCORD_CLIENT_ID=<client id>
DISCORD_CLIENT_SECRET=<client secret>
STAFF_GUILD_ID=<Discord server ID>
```

`apps/web/.env`:

```
VITE_SERVER_URL=http://localhost:3000
```

```bash
bun run dev
```

Web: <http://localhost:3001> · API: <http://localhost:3000>. The server applies database migrations on start.

## Deploy on Dokploy

1. Create a **Docker Compose** service from this GitHub repo, compose path `docker-compose.yml`.
2. Environment:

   ```
   WEB_URL=https://aimdle-draw.gtp.sn0-y.moe
   API_URL=https://api.aimdle-draw.gtp.sn0-y.moe
   BETTER_AUTH_SECRET=<openssl rand -base64 32>
   DISCORD_CLIENT_ID=<client id>
   DISCORD_CLIENT_SECRET=<client secret>
   STAFF_GUILD_ID=<Discord server ID>
   ```

3. Domains, both with HTTPS:
   - `web` service, port 80 → `WEB_URL`
   - `server` service, port 3000 → `API_URL`
4. Add `<API_URL>/api/auth/callback/discord` to the Discord app's redirects, then deploy.

Keep both domains under the same parent domain (as above) so the sign-in cookie is not treated as third-party. `API_URL` is baked into the web build, so redeploy after changing it.

## Scripts

- `bun run dev`: web and server in watch mode
- `bun run build`: production build
- `bun run check-types`: type check
- `bun run check`: Biome lint and format
- `bun run db:generate`: new migration after a schema change (run from `packages/db`)
