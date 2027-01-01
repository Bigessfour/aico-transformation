"""CSV Registry: unified CSV configuration and registry management for tools, skills, and hooks."""
import csv
import os
import re
import tempfile
from pathlib import Path
from codebuddy import ROOT, CONFIGS, PROFILE

CSV_DIR = CONFIGS / "csv"

SCHEMAS = {
    "tools": ["name", "folder", "description", "handler", "enabled"],
    "skills": ["name", "folder", "description", "enabled"],
    "hooks": ["event", "client", "command", "enabled"],
}

NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
TOOL_NAME_RE = re.compile(r"^[a-z0-9]+(_[a-z0-9]+)*$")


def get_csv_path(kind: str) -> Path:
    if kind not in SCHEMAS:
        raise ValueError(f"Unknown registry kind '{kind}'. Valid kinds: {', '.join(sorted(SCHEMAS.keys()))}")
    return CSV_DIR / f"{kind}.csv"


def default_rows_from_discovery(kind: str):
    if kind == "tools":
        tool_roots = [ROOT / PROFILE["resources"] / "tools", *(ROOT / p for p in PROFILE.get("tool_roots", []))]
        import json
        rows = []
        for path in sorted((p for root in tool_roots if root.is_dir() for p in root.glob("*/tool.json")), key=lambda p: p.parent.name):
            try:
                spec = json.loads(path.read_text())
                folder_name = path.parent.name
                name = spec.get("name", folder_name.replace("-", "_"))
                rows.append({
                    "name": name,
                    "folder": folder_name,
                    "description": spec.get("description", ""),
                    "handler": spec.get("handler", ""),
                    "enabled": "true",
                })
            except Exception:
                continue
        return rows
    if kind == "skills":
        skill_root = ROOT / PROFILE["resources"] / "skills"
        rows = []
        for path in sorted(skill_root.glob("*/SKILL.md")) if skill_root.is_dir() else []:
            lines = path.read_text().splitlines()
            meta = {}
            if lines and lines[0].strip() == "---":
                for line in lines[1:]:
                    if line.strip() == "---":
                        break
                    k, _, v = line.partition(":")
                    meta[k.strip()] = v.strip().strip('"')
            folder_name = path.parent.name
            name = meta.get("name", folder_name)
            rows.append({
                "name": name,
                "folder": folder_name,
                "description": meta.get("description", ""),
                "enabled": "true",
            })
        return rows
    if kind == "hooks":
        return []
    return []


def ensure_initialized():
    CSV_DIR.mkdir(parents=True, exist_ok=True)
    for kind in SCHEMAS:
        path = get_csv_path(kind)
        if not path.is_file():
            rows = default_rows_from_discovery(kind)
            _write_file(kind, rows)


def read_all(kind: str):
    ensure_initialized()
    path = get_csv_path(kind)
    if not path.is_file():
        return []
    with open(path, "r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _write_file(kind: str, rows):
    path = get_csv_path(kind)
    fieldnames = SCHEMAS[kind]
    temp_dir = path.parent
    temp_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=temp_dir, delete=False, encoding="utf-8", newline="") as tf:
        tmp_name = tf.name
        writer = csv.DictWriter(tf, fieldnames=fieldnames)
        writer.writeheader()
        for r in rows:
            clean_row = {k: str(r.get(k, "")).strip() for k in fieldnames}
            writer.writerow(clean_row)
    os.replace(tmp_name, path)


def write_all(kind: str, rows):
    ensure_initialized()
    _write_file(kind, rows)


def list_items(kind: str):
    return read_all(kind)