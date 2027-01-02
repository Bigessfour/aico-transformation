"""Julius CodeBuddy harness entrypoint for the portal Lambda (Bedrock provider)."""
from __future__ import annotations

import json
import os
import re
import shutil
import stat
import tempfile
import time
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



def _normalize_usage(raw: dict | None) -> dict:
    if not isinstance(raw, dict):
        return {"inputTokens": 0, "outputTokens": 0, "totalTokens": 0}
    inp = int(raw.get("inputTokens") or raw.get("input_tokens") or 0)
    out = int(raw.get("outputTokens") or raw.get("output_tokens") or 0)
    tot = int(raw.get("totalTokens") or raw.get("total_tokens") or (inp + out))
    return {"inputTokens": inp, "outputTokens": out, "totalTokens": tot}


def _estimate_cost_usd(usage: dict) -> float:
    # Default Bedrock Grok estimate ($3 / 1M input, $15 / 1M output), overridable via env.
    in_rate = float(os.environ.get("CODEBUDDY_INPUT_COST_PER_1M", "3.0"))
    out_rate = float(os.environ.get("CODEBUDDY_OUTPUT_COST_PER_1M", "15.0"))
    cost = (usage["inputTokens"] * in_rate + usage["outputTokens"] * out_rate) / 1_000_000.0
    return round(cost, 6)


def _sum_receipt_usage(models_list: list | None) -> dict:
    inp = out = tot = 0
    for item in models_list or []:
        if isinstance(item, dict) and item.get("usage"):
            u = _normalize_usage(item["usage"])
            inp += u["inputTokens"]
            out += u["outputTokens"]
            tot += u["totalTokens"]
    return {"inputTokens": inp, "outputTokens": out, "totalTokens": tot}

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

    t0 = time.perf_counter()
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

        raw_usage = bedrock_mod.converse_stream(
            config,
            [{"role": "system", "content": system}, *messages],
            on_delta=_delta,
            max_tokens=max_tokens,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000)
        usage = _normalize_usage(raw_usage)
        full = "".join(chunks)
        plan, actions = parse_board_actions(full)
        if len(plan) > _LIMIT_PLAN:
            plan = plan[:_LIMIT_PLAN] + "…"
        return {
            "plan": plan,
            "model": config["model"],
            "actions": actions,
            "supportsStreaming": True,
            "usage": usage,
            "latencyMs": latency_ms,
            "estimatedCostUsd": _estimate_cost_usd(usage),
        }

    result = agent.reply(user_text, history=history, config=config, skill=skill)
    latency_ms = round((time.perf_counter() - t0) * 1000)
    usage = _sum_receipt_usage(result.get("models"))
    plan, actions = parse_board_actions(result["text"])
    if len(plan) > _LIMIT_PLAN:
        plan = plan[:_LIMIT_PLAN] + "…"
    return {
        "plan": plan,
        "model": config["model"],
        "actions": actions,
        "supportsStreaming": True,
        "usage": usage,
        "latencyMs": latency_ms,
        "estimatedCostUsd": _estimate_cost_usd(usage),
    }