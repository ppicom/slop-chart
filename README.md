# Slop Chart

A private, pixel-art scoreboard for teams that use generative AI. Spot a made-up citation or an impossible API call, flag the person who sent it, and see who’s treating the team when the round ends.

![The demo team’s weekly scoreboard, with a crowned slime, ranked players, stakes and recent flags](docs/scoreboard.png)

## Run locally

**Already have PostgreSQL 17 data?** Follow the [one-time database upgrade](docs/postgres-upgrade.md) before starting this version. The stack will refuse to create a blank database if it finds an old cluster.

With Docker and a recent Docker Compose plugin, run

```sh
docker compose up --build -d --wait
```

Open [Slop Chart](http://localhost:3000). Try the **Demo team** or select **Sign up** to start a real team. Email and password work immediately. The demo lives in browser storage and never writes to the team database.

Compose binds the app to localhost on port 3000 and PostgreSQL 19 on port 5441. The `pgdata19` volume keeps users, sessions, teams and scores across restarts. On localhost only, the app generates a persistent development auth secret if none is set. Use `docker compose down` to stop both services and keep the data.

### Try a complete round

1. Create an account and choose **Create a team**. Set the time zone, round length, number of hosts and a friendly task.
2. Select **Invite**, create a link, and open it in a different browser profile. Sign up as a second player and accept. Anyone with the link can join for seven days. The owner can revoke all open links under **Team**.
3. Pick **Flag Slop** or a flag icon next to a player. Choose a reason and optionally add a note. Both browsers update. Keep notes friendly and leave out confidential material. The team can see the author and the note.
4. To try the outcome immediately, the owner can select **Team → End round now**. This makes the current standings final.
5. The hosts or owner can select **History → View treat → Invite the team**. Post a date, description and optional HTTPS meeting link. Members see it in the app and can download a one-hour calendar event. Mark the treat settled when it’s done.

Use the team menu to join or create more teams. Each has its own scoreboard and rules. Open **Edit profile** to update your display name and pixel avatar across all teams. Email users can also change their password here, which signs them out on other devices.

### Scoring

- Each flag adds one point to a teammate in that team’s current round. You cannot flag yourself. You can undo your own flags from **Activity** until the round ends.
- The highest score ranks first. In a tie, whoever reached the score first ranks higher. Only players with points can owe a treat. The medal icons mark the first three positive scores. **On the hook** follows the team’s chosen number of hosts.
- Weekly rounds end at local midnight on Monday. Monthly rounds end at local midnight on the first. Custom rounds run for 1–365 calendar days, counting the start date. The initial round starts when the team is created and can be shorter than a full period.
- A change in length takes effect next round. The task and number of hosts (1–100) can change during a round. The team time zone stays fixed.
- Only current members appear in the live standings. Leaving preserves old flags and final results. The owner can remove members or transfer ownership to a teammate before leaving.

## Development

Use Node.js 26 and npm. The server runs TypeScript directly with Node’s built-in type stripping. The dev server mounts Vite and the API on the same origin. If you already started the full Compose stack, free the app port first.

```sh
docker compose stop app
docker compose up -d --wait db
npm ci
npm run dev
```

Vite updates client files as you edit. Restart the dev server after changing server code, migrations or environment variables. To serve the compiled frontend, use `npm run build` then `npm start`.

Copy [.env.example](.env.example) to `.env` for local overrides. For a different app port, update both `PORT` and `APP_URL`. For another Postgres host port, set `DB_PORT` and point the local `DATABASE_URL` and `TEST_DATABASE_URL` at it. Compose always uses its internal database connection for the app.

### Tests

```sh
npm test
npm run test:integration
npm run test:e2e
npm run format:check
```

- The unit tests cover ranks, ties, DST, calendar exports and email configuration.
- Integration and browser tests need the local database above. They create and drop randomly named, isolated schemas. To use a separate test database, export `TEST_DATABASE_URL` for both commands. The database role needs permission to create schemas. Use a disposable test database.
- Integration tests exercise private team access, concurrency, missed rounds, restart persistence, cross-instance updates, email verification, password recovery and the OAuth callbacks. External authentication and delivery services use test fixtures.
- The browser suite builds the app, starts a test server on port 3181 and runs Playwright with accessibility checks. It uses installed Chrome on macOS. Elsewhere, install a browser with `npx playwright install chromium` or set `CHROME_CHANNEL=chrome` if Chrome is already installed.
- To repeat the suite in Firefox and WebKit as well, run `npx playwright install firefox webkit` and then `CROSS_BROWSER=1 npm run test:e2e`.
- `bash tests/postgres-upgrade.sh` exercises the upgrade in a disposable Compose project. It checks that existing sessions still work and the team, invitation, flags and standings survive.

### How it works

The React client in [client](client/) uses React Router and TanStack Query. The Node and Express API in [server](server/) serves the built app, handles Better Auth sessions, and stores the game in PostgreSQL. [shared](shared/) contains the types and ranking code used by both the demo and the real scoreboard.

Startup serializes Better Auth migrations and versioned [SQL migrations](server/migrations/) with a Postgres advisory lock. Game transactions lock one team at a time. Before each team operation the server closes any elapsed rounds, saves their standings, and opens the correct current round. This works after downtime without a scheduled job. A flag submitted for a stale round is rejected.

Postgres notifications tell each app instance about committed team changes. A member-only event stream prompts a fresh read of authorized data. The client also polls as a fallback. Use a direct Postgres connection or a pool that supports session-level `LISTEN`.

## Deployment and sign-in

See the [Railway deployment and authentication guide](docs/deployment.md) for the service setup, health check, OAuth callbacks, HTTPS email delivery and SMTP configuration.
