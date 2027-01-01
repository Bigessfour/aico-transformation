"""Deterministic guardrails (portal workspace uses minimal rules)."""
import json
from pathlib import Path

from codebuddy import RESOURCES

RULES = RESOURCES / "guardrails/rules.json"


def rules():
    if not RULES.is_file():
        return []
    return json.loads(RULES.read_text()).get("rules", [])


def check(tool_name, tool_input):
    return "allow", None, ""


def tool_args(args, root):
    return dict(args or {})