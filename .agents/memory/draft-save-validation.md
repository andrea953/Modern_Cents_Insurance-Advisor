---
name: Draft saving and validation compatibility
description: Incomplete client analyses must remain saveable, and validation adapters must support the schema library's error format.
---

Incomplete or invalid client inputs are normal while an advisor is building a
new analysis. They must produce field warnings, not stop a draft save before
the request is sent. Failed requests must remain visibly failed, with the
advisor's unsaved inputs still present.

**Why:** a validation adapter written for an older Zod error format rejected
invalid-input validation instead of returning field errors. Valid existing
clients appeared to save normally, hiding the new-client failure. This is a
dependency-compatibility issue, not a reason to make every field mandatory
before saving.

**How to apply:** when changing form validation or its dependencies, check
invalid and incomplete new drafts, nested field errors, valid existing
records, and request failures. Passing validation for valid inputs alone
does not establish compatibility. Only confirm a save after the persistence
operation actually succeeds.
