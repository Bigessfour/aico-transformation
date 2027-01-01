"""Julius CodeBuddy harness entrypoint for the portal Lambda (Bedrock provider)."""
from __future__ import annotations

import json
import os
import re
import shutil
import stat
import tempfile
import sys
from pathlib import Path

_LIMIT_PLAN = 12_000
_BOARD_ACTIONS_RE = re.compile(
    r"```board-actions\s*([\s\S]*?)```",
    re.IGNORECASE,
)


def _setup_paths():
    base = Path(__file__).resolve().parents[1]
    harness_src = base / "harness" / "src"
    workspace = base / "workspace"
    if str(harness_src) not in sys.path:
        sys.path.insert(0, str(harness_src))
    if "CODEBUDDY_WORKSPACE" not in os.environ:
        # Lambda's deployment directory is read-only, but the harness creates registry files.
        if os.environ.get("AWS_LAMBDA_FUNCTION_NAME") or not os.access(workspace, os.W_OK):
            writable = Path(tempfile.gettempdir()) / "codebuddy-workspace"
            if not (writable / "VERSION").is_file():
                staging = Path(tempfile.mkdtemp(prefix="codebuddy-workspace-", dir=tempfile.gettempdir()))
                try:
                    shutil.copytree(workspace, staging, dirs_exist_ok=True)
                    for path in [staging, *staging.rglob("*")]:
                        mode = path.stat().st_mode
                        path.chmod(mode | stat.S_IWUSR | (stat.S_IXUSR if path.is_dir() else 0))
                    if writable.exists():
                        shutil.rmtree(writable)
                    staging.rename(writable)
                finally:
                    if staging.exists():
                        shutil.rmtree(staging, ignore_errors=True)
            workspace = writable
        os.environ["CODEBUDDY_WORKSPACE"] = str(workspace)
    os.environ.setdefault("CODEBUDDY_DIR", "/tmp/codebuddy-state")
    os.environ.setdefault("CODEBUDDY_PROVIDER", "bedrock")


def parse_board_actions(text: str) -> tuple[str, list[dict]]:
    match = _BOARD_ACTIONS_RE.search(text or "")
    if not match:
        return (text or "").strip(), []
    raw = match.group(1).strip()
    plan = _BOARD_ACTIONS_RE.sub("", text or "").strip()
    try:
        actions = json.loads(raw)
        if not isinstance(actions, list):
            actions = []
    except json.JSONDecodeError:
        actions = []
    return plan, actions


def _skill_text(skill_name: str) -> str | None:
    from codebuddy.core.registry import registry

    for item in registry.skills():
        if item.get("folder") == skill_name or item.get("name") == skill_name:
            path = item.get("path")
            if path and path.is_file():
                return path.read_text()
    return None


def run_advise(
    *,
    user_text: str,
    skill_name: str = "ticket-board",
    history: list[dict] | None = None,
    stream: bool = False,
    on_delta=None,
    max_tokens: int = 2048,
) -> dict:
    _setup_paths()
    from codebuddy import agent, models
    from codebuddy import bedrock as bedrock_mod

    skill = _skill_text(skill_name)
    config = models.settings()
    if not config.get("model"):
        config["model"] = os.environ.get("BEDROCK_MODEL_ID", "us.xai.grok-4.7")

    if stream and on_delta is not None:
        from codebuddy import PROFILE

        system = PROFILE["identity"]
        if skill:
            system += "\nAdditional selected skill:\n" + skill
        messages = [
            *([{"role": m["role"], "content": m["content"]} for m in (history or [])]),
            {"role": "user", "content": user_text},
        ]
        chunks: list[str] = []

        def _delta(part: str):
            chunks.append(part)
            on_delta(part)

        bedrock_mod.converse_stream(
            config,
            [{"role": "system", "content": system}, *messages],
            on_delta=_delta,
            max_tokens=max_tokens,
        )
        full = "".join(chunks)
        plan, actions = parse_board_actions(full)
        if len(plan) > _LIMIT_PLAN:
            plan = plan[:_LIMIT_PLAN] + "…"
        return {
            "plan": plan,
            "model": config["model"],
            "actions": actions,
            "supportsStreaming": True,
        }

    result = agent.reply(user_text, history=history, config=config, skill=skill)
    plan, actions = parse_board_actions(result["text"])
    if len(plan) > _LIMIT_PLAN:
        plan = plan[:_LIMIT_PLAN] + "…"
    return {
        "plan": plan,
        "model": config["model"],
        "actions": actions,
        "supportsStreaming": True,
    }