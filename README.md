# Kolbo (כלבו)

An open-source, Hebrew-only, self-hosted e-commerce platform. One deployment runs one Store, which the Merchant manages through the Admin Panel.

Kolbo is at an early stage. So far a Merchant can sign in to the Admin Panel and add, edit and delete Products, give them options such as size and color, and set a price, an image and an Out of Stock state for each Variant. Products are grouped into Categories, and all of it appears in the storefront, where Customers can collect Variants in a Cart. The homepage features the newest Product and leads to the Categories. The Merchant can set the Store's name and logo. Images are kept in Postgres, so a database backup includes them. The Merchant sets up Shipping Methods, and a Customer goes on from the Cart to fill in their details, choose one and see a summary. Payment isn't connected yet, so a purchase can't be completed. The Merchant sees every Order and its details in the Admin Panel, and one that stays unpaid for 24 hours is cancelled. See [docs/v1-scope.md](docs/v1-scope.md) for what v1 will include.

## Run it with Docker

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open <http://localhost:3000>. To check the database connection, open <http://localhost:3000/api/health>, which answers `{"status":"ok"}`.

The app applies pending database migrations each time it starts. Data is kept in the `db-data` Docker volume. `docker compose down` keeps it, and `docker compose down --volumes` deletes it.

While it runs, the app cancels Orders that stayed unpaid for 24 hours. It checks when it starts and every 5 minutes, so there is no scheduled job to set up.

Before you run a real Store:

- Set your own `POSTGRES_PASSWORD` in `.env` before the first start. Postgres stores the password when it creates the volume, so changing `.env` later doesn't change it.
- Set a long, random `ADMIN_PASSWORD` (see [Sign in](#sign-in-to-the-admin-panel)).
- Put a reverse proxy with HTTPS in front of port 3000, and set `APP_URL` to the public address.

## Run it on Vercel

You need a [Vercel](https://vercel.com) account and a Postgres database that is reachable from the internet. These steps use [Neon](https://neon.com). Vercel's free Hobby plan is only for [personal or non-commercial use](https://vercel.com/legal/terms), so a Store that sells needs the Pro plan.

**A new Store:** [deploy with one click](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDavidMarom%2Fkolbo&project-name=kolbo&repository-name=kolbo&env=ADMIN_EMAIL%2CADMIN_PASSWORD&envDescription=The%20address%20and%20password%20that%20sign%20in%20to%20the%20Admin%20Panel.%20The%20password%20needs%20at%20least%2012%20characters.&envLink=https%3A%2F%2Fgithub.com%2FDavidMarom%2Fkolbo%23run-it-on-vercel&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D). Vercel copies Kolbo into your GitHub account, creates a Neon database, and asks for `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

**A fork you already have:**

1. Create a Neon project in the AWS Frankfurt region, which is where `vercel.json` runs the app. Copy its pooled connection string.
2. [Import the repository](https://vercel.com/new) into Vercel. Before you deploy, add `DATABASE_URL` (the connection string), `ADMIN_EMAIL` and `ADMIN_PASSWORD` under Environment Variables.
3. Deploy, then open `/api/health` on the new address. It answers `{"status":"ok"}`.

Every push to `main` deploys a new version. The build applies pending database migrations just before the version goes live. If a migration fails, the deployment fails and the previous version stays up.

How it differs from Docker:

- Other branches get preview deployments, and these don't run migrations. Under Settings → Environment Variables, limit `DATABASE_URL` to Production, or a preview works on the real Store's data.
- There is no 5-minute check for unpaid Orders. They are cancelled when the Merchant opens the Orders screen, and the checkout refuses them after 24 hours either way.
- `APP_URL` isn't needed.
- A changed environment variable takes effect only in the next deployment.

## Sign in to the Admin Panel

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, restart the app, and type both at `/admin/sign-in`. Nobody can sign in until both are set. Kolbo doesn't send email yet, so there is no SMTP to set up, and the way to replace a forgotten password is to set a new one.

The password needs at least 12 characters. Nothing limits the number of guesses, so generate a random one, for example with `openssl rand -base64 24`. Changing it doesn't end sessions that are already open. They last up to 30 days.

## Configuration

All configuration is in environment variables. [.env.example](.env.example) says what each one is for and where to get it.

| Variable | Needed | Purpose |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | With Docker Compose | Password of the bundled Postgres |
| `DATABASE_URL` | Without Docker Compose | Postgres connection string |
| `APP_URL` | Behind HTTPS, except on Vercel | Public address of the Store. If it starts with `https://`, cookies are sent only over HTTPS |
| `ADMIN_EMAIL` | To sign in | Address the first Merchant signs in with |
| `ADMIN_PASSWORD` | To sign in | Password the first Merchant signs in with, at least 12 characters |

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

The browser test uses its own database, `kolbo_e2e_test`. Before the first run, install its browser with `npx playwright install chromium`.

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
