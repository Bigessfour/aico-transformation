# Feature documentation

Each accepted feature has two documentation touchpoints:

1. **`features/<feature-name>/README.md`** — What the feature does, how to run or test it locally, and any environment variables. Lives next to the code.
2. **`docs/features/<feature-name>.md`** — A short product-oriented description for leadership: problem solved, who it’s for, links to the epic ticket, and status. Updated in the same pull request that ships or changes the feature.

When you add a feature:

- Copy `features/_template/` to `features/<feature-name>/` (kebab-case).
- Fill in `feature.json` (epic issue number, owner GitHub username, status).
- Register the feature entry point in `apps/portal` when the feature should appear in the staff portal.
- Add `docs/features/<feature-name>.md` before merge.

Status values in `feature.json` are typically: `planned`, `in-progress`, `done`, or `paused`.