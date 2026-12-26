# Next.js + Postgres + Drizzle, in one app

Kolbo is a single Next.js (App Router, TypeScript) app that serves both the storefront and the Admin Panel, backed by Postgres through Drizzle ORM. Docker plus Postgres is the main deployment path, and a one-click Vercel deploy is documented as another path. One app matches one deployment = one Store (ADR-0001). Next.js runs the same on a VPS and on serverless. Drizzle's plain-SQL migrations are easy for Store Operators to read and merge when they pull upstream releases into their forks (ADR-0002).

## Consequences

- No persistent disk can be assumed. Images are stored in Postgres by default, and in an S3-compatible bucket when its env variables are set.
- Kolbo sends no email for now. When it does, email goes out over generic SMTP, so no particular email provider is required.
