"""Configs: harness.yml (folders the agent may use) and tools.yml in the profile's configs folder."""
import os
from pathlib import Path

from codebuddy import ROOT, CONFIGS, NAME, env, shown as relative
from codebuddy.configuration import load

OWN = False


def own_file():
    return Path(env("DIR") or ROOT / ("." + NAME)) / "harness.yml"


def directories():
    path = CONFIGS / "harness.yml"
    if not path.is_file():
        return {"workspace": {"path": ROOT.resolve(), "access": "read", "required": True}}
    entries = dict(load(path)["directories"])
    found = {}
    for name, d in entries.items():
        found[name] = {"path": (ROOT / Path(str(d["path"]))).resolve(),
                       "access": d.get("access", "read"), "required": bool(d.get("required", False))}
    return found


def tool(name):
    tools_path = CONFIGS / "tools.yml"
    if not tools_path.is_file():
        return {}
    return load(tools_path).get(name) or {}


def folder(ref):
    name, _, sub = ref.partition("/")
    dirs = directories()
    if name not in dirs:
        raise ValueError(f"{ref}: '{name}' is not a directory in {relative(CONFIGS / 'harness.yml')}")
    path = (dirs[name]["path"] / sub).resolve()
    if not path.is_relative_to(dirs[name]["path"]):
        raise ValueError(f"{ref}: must stay inside the {name} directory")
    return path


def shown(path):
    return os.path.relpath(path, ROOT)