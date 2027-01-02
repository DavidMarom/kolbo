# Product

<!-- impeccable:product-schema 1 -->

Product facts for the Impeccable design skill, taken from GLOSSARY.md, docs/v1-scope.md and docs/adr/. Those files win where they differ.

## Platform

web

## Users

- The Merchant runs one Store from the Admin Panel: checks sales and waiting Orders, edits Products, and sets up shipping, payment and the storefront's look. Assumed, not confirmed: not a technical person, often on a phone.
- Customers buy in the storefront, as guests.
- Store Operators and site builders install Kolbo and keep a fork of it.

## Product Purpose

Kolbo (כלבו) is an open-source, self-hosted e-commerce platform. One deployment runs one Store.

## Capabilities and Constraints

- Hebrew only, right to left. UI strings are written in the code, with no translation keys.
- Forks merge upstream releases, so changes stay small and there are few dependencies.
- Use the terms of GLOSSARY.md.

## Brand Commitments

- The Kolbo logo, the word "כלבו" in 1970s lettering with orange stripes, appears in the Admin Panel. The storefront shows the Store's own name and logo.
- The Admin Panel uses the Assistant font.
