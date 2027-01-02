# Upgrades are fork-and-own; there are no extension points

Kolbo has no plugin, hook or theme-extension system. A Store Operator who wants changes beyond what the Admin Panel offers edits the source directly and merges upstream releases with git. Kolbo makes no compatibility guarantee for changed code. We chose this over a plugin architecture to keep the core small and easy to read. The source code is the extension point.

## Consequences

- Upstream code should stay easy to merge: small, focused changes and documented migrations in release notes.
- Do not add a plugin system "to help with upgrades" without revisiting this decision.
- A Merchant whose Store has no changes of its own doesn't need git: the Admin Panel can update it (ADR-0007).
