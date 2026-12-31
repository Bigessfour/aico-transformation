# Julius CodeBuddy harness (vendored)

Snapshot of [codeplatoon-devops/AICO-Codebuddy](https://github.com/codeplatoon-devops/AICO-Codebuddy) at commit in `PINNED_COMMIT` (same pin as `AICO-Instructor-Tools` submodule `AICO-Bots/CodeBuddy`).

Lambda sets `CODEBUDDY_WORKSPACE` to `packages/codebuddy/workspace` and prepends this tree’s `src` on `PYTHONPATH`. Bedrock transport is added in `packages/codebuddy/python/bedrock_patch.py` (not in upstream).

To refresh from upstream (maintainers):

```bash
git submodule add https://github.com/codeplatoon-devops/AICO-Codebuddy.git packages/codebuddy/harness/src_upstream
# or copy src/codebuddy from a fresh checkout at the pinned SHA
```