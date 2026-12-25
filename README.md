# Kolbo (כלבו)

An open-source, Hebrew-only, self-hosted e-commerce platform. One deployment runs one Store, which the Merchant manages through the Admin Panel.

Kolbo is at an early stage. So far a Merchant can sign in to the Admin Panel with an emailed link and add a Product without options, and the Product appears in the storefront. There is no checkout yet. See [docs/v1-scope.md](docs/v1-scope.md) for what v1 will include.

## Run it with Docker

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open <http://localhost:3000>. To check the database connection, open <http://localhost:3000/api/health>, which answers `{"status":"ok"}`.

The app applies pending database migrations each time it starts. Data is kept in the `db-data` Docker volume. `docker compose down` keeps it, and `docker compose down --volumes` deletes it.

Before you run a real Store:

- Set your own `POSTGRES_PASSWORD` in `.env` before the first start. Postgres stores the password when it creates the volume, so changing `.env` later doesn't change it.
- Put a reverse proxy with HTTPS in front of port 3000, and set `APP_URL` to the public address.

## Sign in to the Admin Panel

Set `APP_URL`, `ADMIN_EMAIL` and the `SMTP_*` variables. When the app starts and `ADMIN_EMAIL` isn't a Merchant yet, it makes that address a Merchant and emails it a sign-in link. After that, ask for a new link at `/admin/sign-in`. A link works once, for 30 minutes, and at most one is sent per minute.

If no email arrives, look for the reason in the app's log. Under `npm run dev`, if SMTP isn't set, the email is printed to the terminal instead.

## Configuration

All configuration is in environment variables. [.env.example](.env.example) says what each one is for and where to get it.

| Variable | Needed | Purpose |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | With Docker Compose | Password of the bundled Postgres |
| `DATABASE_URL` | Without Docker Compose | Postgres connection string |
| `APP_URL` | To sign in | Public address of the Store, for links in emails |
| `ADMIN_EMAIL` | To sign in | Email address of the first Merchant |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | To sign in | Outgoing email |

## Develop

You need Node.js 22.18 or later. CI and the Docker image use the version in [.nvmrc](.nvmrc).

```bash
cp .env.example .env
npm install
docker compose up --detach db
npm run db:migrate
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the app with hot reload |
| `npm run lint` | Runs ESLint |
| `npm run typecheck` | Checks types |
| `npm test` | Runs the tests on a real Postgres |
| `npm run test:e2e` | Builds the app and tests it in a browser |
| `npm run build` | Builds for production |
| `npm run db:generate` | Writes a SQL migration to `drizzle/` from the schema changes |
| `npm run db:migrate` | Applies pending migrations to `DATABASE_URL` |

The tests drop and recreate a separate database, `kolbo_test`, on the Postgres that Docker Compose runs. To use another server, set `TEST_DATABASE_URL` to a database whose name ends in `_test`.

The browser test uses its own database, `kolbo_e2e_test`, and its own mail server. Before the first run, install its browser with `npx playwright install chromium`.

### Change the database schema

1. Edit or add a file in `src/db/schema/`, and re-export it from `src/db/schema/index.ts`.
2. Run `npm run db:generate`, and read the SQL it writes.
3. Commit the schema and the migration together. CI fails if they don't match.

## Project documents

- [GLOSSARY.md](GLOSSARY.md): the terms used in code and UI
- [docs/v1-scope.md](docs/v1-scope.md): what v1 includes
- [docs/adr/](docs/adr/): architecture decisions

## License

[GPL-3.0](LICENSE)
