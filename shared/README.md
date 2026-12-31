# Shared code

Place UI components, types, and utilities here **only when two or more features** need the same code. Until then, keep code inside the feature folder.

Import shared modules from features and from `apps/portal` using the package path configured in the monorepo (for example `@aico/shared/...` once packages are linked).

**Do not import one feature folder from another.** CI enforces this; use `shared/` as the only cross-feature import path.