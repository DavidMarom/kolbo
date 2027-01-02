# Kolbo (כלבו)

An open-source, Hebrew-only, self-hosted e-commerce platform. One deployment runs one Store, which the Merchant manages through the Admin Panel.

Kolbo is at an early stage. So far a Merchant can sign in to the Admin Panel and add, edit and delete Products, give them options such as size and color, and set a price, an image and a stock for each Variant. Products are grouped into Categories, and all of it appears in the storefront, where Customers can collect Variants in a Cart. The homepage features the newest Product, or one that the Merchant chooses, and leads to the Categories. The Merchant can set the Store's name and logo. Images are kept in Postgres, so a database backup includes them. The Merchant can also [download a Backup](#back-up-and-move-a-store) of the whole Store. The Merchant sets up Shipping Methods, and a Customer goes on from the Cart to fill in their details, choose one and see a summary. A Customer can type the code of a Coupon that the Merchant made in the Cart. They pay on Tranzila's hosted page, once the Merchant [connects Tranzila](#connect-tranzila). The Merchant sees every Order and its details in the Admin Panel, and one that stays unpaid for 24 hours is cancelled. See [docs/v1-scope.md](docs/v1-scope.md) for what v1 will include.

## Run it with Docker

You need [Docker](https://docs.docker.com/get-started/get-docker/) with Compose.

```bash
cp .env.example .env
docker compose up --build
```

Open <http://localhost:3000>, and <http://localhost:3000/admin> to [choose your email and password](#sign-in-to-the-admin-panel). `.env` needs no changes to try Kolbo on your own computer. To check the database connection, open <http://localhost:3000/api/health>, which answers `{"status":"ok"}`.

The app applies pending database migrations each time it starts. Data is kept in the `db-data` Docker volume. `docker compose down` keeps it, and `docker compose down --volumes` deletes it.

While it runs, the app cancels Orders that stayed unpaid for 24 hours. It checks when it starts and every 5 minutes, so there is no scheduled job to set up.

Before you run a real Store:

- Set your own `POSTGRES_PASSWORD` in `.env` before the first start. Postgres stores the password when it creates the volume, so changing `.env` later doesn't change it.
- Choose a long, random password for the Admin Panel (see [Sign in](#sign-in-to-the-admin-panel)), before the Store is open to the internet.
- Put a reverse proxy with HTTPS in front of port 3000, and set `APP_URL` to the public address. Tranzila sends its payment notifications there.

## Run it on Vercel

You need a [Vercel](https://vercel.com) account and a Postgres database that is reachable from the internet. These steps use [Neon](https://neon.com). Vercel's free Hobby plan is only for [personal or non-commercial use](https://vercel.com/legal/terms), so a Store that sells needs the Pro plan.

**A new Store:** [deploy with one click](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDavidMarom%2Fkolbo&project-name=kolbo&repository-name=kolbo&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22neon%22%2C%22productSlug%22%3A%22neon%22%2C%22protocol%22%3A%22storage%22%7D%5D). Vercel copies Kolbo into your GitHub account and creates a Neon database. When it's up, open `/admin` to [choose your email and password](#sign-in-to-the-admin-panel).

**A fork you already have:**

1. Create a Neon project in the AWS Frankfurt region, which is where `vercel.json` runs the app. Copy its pooled connection string.
2. [Import the repository](https://vercel.com/new) into Vercel. Before you deploy, add `DATABASE_URL` (the connection string) under Environment Variables.
3. Deploy, then open `/api/health` on the new address. It answers `{"status":"ok"}`.
4. Open `/admin` to [choose your email and password](#sign-in-to-the-admin-panel).

Every push to `main` deploys a new version. The build applies pending database migrations just before the version goes live. If a migration fails, the deployment fails and the previous version stays up.

How it differs from Docker:

- Other branches get preview deployments, and these don't run migrations. Under Settings → Environment Variables, limit `DATABASE_URL` to Production, or a preview works on the real Store's data.
- There is no 5-minute check for unpaid Orders. They are cancelled when the Merchant opens the Orders screen, and the checkout refuses them after 24 hours either way.
- `APP_URL` isn't needed.
- A changed environment variable takes effect only in the next deployment.

## Sign in to the Admin Panel

Open `/admin`. In a new Store it shows a setup screen, where you choose an email address and a password. Do it right after you deploy: until then, whoever opens the screen first becomes the Merchant.

The database keeps only a hash of the password. After that the screen is closed, and `/admin/sign-in` takes its place.

Once you're in, מנהלים is where you add more Merchants, delete them and change your own password. All Merchants have the same rights. Kolbo sends no email, so give a new Merchant their password yourself. A Merchant who forgot theirs can be deleted and added again by another one.

You can set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the environment instead of using the setup screen. They sign in until that Merchant changes the password in the Admin Panel. From then on the new password, in the database, takes the place of that `ADMIN_PASSWORD`. Other Merchants sign in with their own passwords either way.

If nobody can get in, set `ADMIN_EMAIL` to your address and `ADMIN_PASSWORD` to a password that wasn't there before, and restart the app (on Vercel, deploy again). A new `ADMIN_PASSWORD` comes before the password that `ADMIN_EMAIL` has in the database. If only one is set, or the password is too short, nobody can sign in. Don't remove them from a Store that is open to the internet unless a Merchant has a password in the database, because the setup screen would open to everyone.

The password needs at least 12 characters either way. Nothing limits the number of guesses, so generate a random one, for example with `openssl rand -base64 24`. Changing it in the Admin Panel signs you out of every other browser. Changing `ADMIN_PASSWORD` doesn't end sessions that are already open, which last up to 30 days. Kolbo doesn't send email yet, so there is no SMTP to set up.

## Connect Tranzila

Customers pay by card on [Tranzila](https://www.tranzila.com)'s hosted page, which opens inside the checkout. Card details never reach the Store. Until Tranzila is connected the whole checkout still works, with an error in place of the payment form, and no Order can become Paid.

1. Get a terminal (מסוף) from Tranzila, and ask its support for the API service, which comes with an app key and a secret. To try it without real charges, ask for a test terminal.
2. In the Admin Panel, open תשלום and fill in the terminal's name, the app key and the secret. They take effect as soon as you save.
3. Buy something small. The Order should become Paid (שולמה) in the Admin Panel within a few seconds.

You can set `TRANZILA_TERMINAL`, `TRANZILA_APP_KEY` and `TRANZILA_SECRET` in the environment instead. They are used only while nothing is saved in the Admin Panel. The saved values are in the database as they are, not encrypted, so anyone who can read the database can read them. The secret is never shown again in the Admin Panel, and none of the three is in a [Backup](#back-up-and-move-a-store).

There is no address to set up at Tranzila, because Kolbo sends its own with each payment. If the terminal has the token module, Kolbo also locks the amount before the Customer pays (Tranzila calls it Handshake, and it may need turning on in the terminal's iFrame settings).

Tranzila tells the Store about a payment with a call from its server, so the Store needs a public address. On `localhost` the payment page opens, but the browser may block the way back from it, and the Order stays unpaid. Kolbo marks an Order as Paid only after it finds the transaction through Tranzila's API, with the Order's exact total. If it can't, the Order's page in the Admin Panel says so, with the transaction's number, and the reason is in the app's log.

## Back up and move a Store

In the Admin Panel, open גיבוי and download the file. It holds everything in the database, including images, Orders and settings. It isn't encrypted and it has Customers' personal details, so keep it somewhere safe.

To move to another server:

1. Install the same version of Kolbo there, or a newer one, and set its environment variables. The file doesn't hold them, and it doesn't hold the password you sign in with or the connection to Tranzila.
2. Sign in, open גיבוי and upload the file before you add anything. A Store that already has Products, Categories, Shipping Methods, Coupons or Orders refuses it.

On Vercel, a download or an import that takes more than 5 minutes is cut off. A cut-off import changes nothing. For a Store that large, or for scheduled backups, use `pg_dump` or your database host's own backups.

## Update a Store

In the Admin Panel, עדכון גרסה shows which version is installed and what is new in later ones. [CHANGELOG.md](CHANGELOG.md) has the same notes. [Download a Backup](#back-up-and-move-a-store) first.

**On Vercel, from a repository of your own:** the Merchant updates from that screen. The first time, it asks for a GitHub token and explains how to make one: a [fine-grained token](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) for the Store's repository alone, with write access to Contents. After that an update is one click. Kolbo commits the files that the new version changed, and Vercel builds it, migrates the database and puts it live. If that fails, the previous version stays up.

- Files that you changed and the new version didn't stay as you have them. If both changed the same file, nothing is updated and the screen lists those files. Merge the new version with git instead.
- `.github/workflows` is left as it is, because GitHub wants another permission for it.
- The token can change the Store's code, so whoever has it can run code in the Store. It's in the database as it is, not encrypted, and isn't in a Backup. It's valid for a year, and deleting it on GitHub ends it at once.
- A Store from before version 0.2.0 doesn't have this screen, so update it once with git.

**With Docker:** a container can't replace itself, so the screen only says that there is a new version. On the server, run `git pull` and then `docker compose up --build --detach`.

## Configuration

Only the database connection has to be in the environment, and `APP_URL` for a Store behind HTTPS outside Vercel. The sign-in and Tranzila's details are entered in the Admin Panel and kept in the database, and their variables are optional. [.env.example](.env.example) says what each one is for and where to get it.

| Variable | Needed | Purpose |
| --- | --- | --- |
| `POSTGRES_PASSWORD` | With Docker Compose | Password of the bundled Postgres |
| `DATABASE_URL` | Without Docker Compose | Postgres connection string |
| `APP_URL` | Behind HTTPS, except on Vercel | Public address of the Store. If it starts with `https://`, cookies are sent only over HTTPS |
| `ADMIN_EMAIL` | No | Address the first Merchant signs in with, instead of choosing one on the setup screen |
| `ADMIN_PASSWORD` | With `ADMIN_EMAIL` | Password the first Merchant signs in with, at least 12 characters, until they change it in the Admin Panel |
| `TRANZILA_TERMINAL` | No | Name of the Tranzila terminal, instead of entering it in the Admin Panel |
| `TRANZILA_APP_KEY` | No | Public key of Tranzila's API, instead of entering it in the Admin Panel |
| `TRANZILA_SECRET` | No | Secret key of Tranzila's API, instead of entering it in the Admin Panel |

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

### Release a version

Every merge to `main` is a Release, and the Stores that are installed then offer it.

1. Raise the version in `package.json` (`npm version minor --no-git-tag-version`). CI refuses a pull request to `main` with a version that is already out.
2. Add it to [CHANGELOG.md](CHANGELOG.md), in Hebrew and for Merchants. They read it in the Admin Panel.

After the merge, a workflow makes the tag and the GitHub Release. Don't delete or move a tag: an update compares the Store's files with the tag of the version it has.

## Project documents

- [GLOSSARY.md](GLOSSARY.md): the terms used in code and UI
- [docs/v1-scope.md](docs/v1-scope.md): what v1 includes
- [CHANGELOG.md](CHANGELOG.md): what is new in each version, in Hebrew
- [docs/adr/](docs/adr/): architecture decisions

## License

[GPL-3.0](LICENSE)
