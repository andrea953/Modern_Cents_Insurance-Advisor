---
name: Generator upgrade compatibility
description: Non-obvious compatibility checks when updating API generation tooling.
---

Validate newly generated clients and schemas when upgrading the generator, not
just the checked-in output. Keep the React Query generation version explicit
when dependencies are declared through the workspace catalog.

**Why:** automatic version detection can miss catalog-managed React Query and
silently generate an older major's API. Existing generated files can continue
to typecheck while fresh generation requires different browser library types.

**How to apply:** generate into an isolated, ignored copy of the library tree
and compile the fresh output before accepting a generator upgrade. Avoid
replacing checked-in generated files merely to test a dependency update.
