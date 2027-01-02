# Kolbo (כלבו)

Open-source (GPL-3.0), Hebrew-only, self-hosted e-commerce platform: one deployment runs one Store, which the Merchant manages through the Admin Panel.

## Where things are decided

- **Vocabulary**: [GLOSSARY.md](GLOSSARY.md). Use its terms in code, UI copy and commits (`Variant`, not `sku`). When a new domain term is settled, add it there in the same change.
- **Scope**: [docs/v1-scope.md](docs/v1-scope.md). Read it before building or changing a feature. It lists what v1 includes, what is deferred, and what to verify against provider docs before building on it.
- **Architecture**: [docs/adr/](docs/adr/). Read it before changing the stack, deployment, licensing, i18n or how upgrades work. Record a new ADR when a decision is hard to reverse, would surprise a later reader, and came from a real trade-off.
- **Admin design**: [DESIGN.md](DESIGN.md). Read it before changing how the Admin Panel looks. The Impeccable skill (`/impeccable`, in `.claude/skills/impeccable`) reads it too, with [PRODUCT.md](PRODUCT.md).

## Conventions

- UI strings are written in Hebrew directly in the code, with no translation keys (ADR-0004). Identifiers, comments and commit messages are in English.
- Layout is RTL-native: set `dir="rtl"` at the root and use logical CSS properties (`margin-inline-start`, `inset-inline-end`), not left/right.
- Store Operators fork Kolbo and merge upstream releases themselves (ADR-0002). Keep changes small and focused, and keep schema changes as readable Drizzle SQL migrations, so forks merge cleanly.
- Every merge to `main` is a Release that Merchants see in the Admin Panel. Before one, raise the version in `package.json` and describe it in Hebrew, for Merchants, in `CHANGELOG.md` (ADR-0007).
- Every external service is configured through env variables listed in `.env.example`. A new variable goes into `.env.example` with a comment saying what it's for and where to get it, and into the setup docs, in the same change.
