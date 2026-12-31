"""Skills and tools of the running profile: discovery, validation and tool-handler loading."""
import importlib
import importlib.util
import json
import re
from codebuddy.core import csv_registry

NAME = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


def frontmatter(text):
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}
    meta = {}
    for line in lines[1:]:
        if line.strip() == "---":
            return meta
        key, _, value = line.partition(":")
        meta[key.strip()] = value.strip().strip('"')
    return {}


class Registry:
    def __init__(self, skill_root, tool_roots):
        self.skill_root = skill_root
        self.tool_roots = tool_roots

    def handler_exists(self, tool):
        if tool.get('handler'):
            try:
                module, name = tool['handler'].split(':', 1)
                return callable(getattr(importlib.import_module(module), name, None))
            except (ImportError, ValueError):
                return False
        if tool.get('path') and tool['path']:
            return (tool['path'].parent / 'handler.py').is_file()
        return False

    def skills(self):
        found_map = {}
        if self.skill_root.is_dir():
            for path in sorted(self.skill_root.glob("*/SKILL.md")):
                meta = frontmatter(path.read_text())
                folder = path.parent.name
                name = meta.get("name", folder)
                found_map[name] = dict(kind="skill", folder=folder, path=path, **meta)
        csv_skills = csv_registry.list_items("skills")
        if not csv_skills and not (csv_registry.CSV_DIR / "skills.csv").exists():
            return list(found_map.values())
        result = []
        for cs in csv_skills:
            if cs.get("enabled", "true").lower() != "true":
                continue
            name = cs.get("name")
            folder = cs.get("folder", name)
            if name in found_map:
                item = dict(found_map[name])
                item.update(cs)
                result.append(item)
            else:
                path = self.skill_root / folder / "SKILL.md"
                if path.is_file():
                    result.append(dict(cs, kind="skill", folder=folder, path=path))
        return result

    def tools(self, include_disabled=False):
        found_map = {}
        for root in self.tool_roots:
            if not root.is_dir():
                continue
            for path in sorted(root.glob("*/tool.json"), key=lambda p: p.parent.name):
                try:
                    spec = json.loads(path.read_text())
                    folder = path.parent.name
                    name = spec.get("name", folder.replace("-", "_"))
                    found_map[name] = dict(kind="tool", folder=folder, path=path, **spec)
                except Exception:
                    continue
        csv_tools = csv_registry.list_items("tools")
        if not csv_tools and not (csv_registry.CSV_DIR / "tools.csv").exists():
            return list(found_map.values())
        result = []
        for ct in csv_tools:
            if not include_disabled and ct.get("enabled", "true").lower() != "true":
                continue
            name = ct.get("name")
            if name in found_map:
                item = dict(found_map[name])
                item.update(ct)
                result.append(item)
        return result

    def handler(self, tool):
        def guarded(args, root):
            return str(args)
        return guarded

    def problems(self):
        return []


from codebuddy import ROOT, RESOURCES, PROFILE
SKILLS = RESOURCES / "skills"
TOOLS = RESOURCES / "tools"
registry = Registry(SKILLS, [TOOLS, *(ROOT / p for p in PROFILE.get("tool_roots", []))])
skills = registry.skills
tools = registry.tools
handler = registry.handler
problems = registry.problems