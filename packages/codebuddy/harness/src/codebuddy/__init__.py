"""Codebuddy is the agent harness. It runs this repo, or any workspace whose profile.json names it.

A profile workspace (AICO-Bot is one) keeps its own identity, configs, skills, tools and
state; the harness code lives only here. CODEBUDDY_WORKSPACE (set by a profile's launcher)
selects the workspace; without it the harness runs this repository as the student profile.
"""
import json
import os
import sys
from pathlib import Path

HARNESS_HOME = Path(__file__).resolve().parents[2]
ROOT = Path(os.getenv('CODEBUDDY_WORKSPACE') or HARNESS_HOME).expanduser().resolve()
if not (ROOT / 'VERSION').is_file():
    ROOT = HARNESS_HOME

DEFAULTS = {
    'name': 'codebuddy', 'title': 'Codebuddy', 'alias': 'cb',
    'identity': 'You are CodeBuddy, a student tutor. Use registered tools and never claim execution '
                'from prose. Follow workspace guardrails.',
    'teaching': True,
    'configs': 'configs', 'resources': 'src/codebuddy', 'templates': 'harness',
    'docs': 'docs/integrations', 'tests': 'tests', 'agents': None,
    'workspace_file': 'AICO-Codebuddy.code-workspace',
    'executables': ['codebuddy', '.githooks/pre-commit', '.githooks/commit-msg', 'docs/recovery/*.sh'],
    'tool_roots': [], 'python_paths': [], 'commands': {}, 'help': '', 'on_setup': [],
}
_file = ROOT / 'profile.json'
PROFILE = {**DEFAULTS, **(json.loads(_file.read_text()) if _file.is_file() else {})}
NAME, TITLE, ALIAS = PROFILE['name'], PROFILE['title'], PROFILE['alias']
ENV = NAME.upper()
CONFIGS = ROOT / PROFILE['configs']
RESOURCES = ROOT / PROFILE['resources']
TEMPLATES = ROOT / PROFILE['templates']
DOCS = ROOT / PROFILE['docs']
for _path in reversed(PROFILE['python_paths']):
    if str((ROOT / _path).resolve()) not in sys.path:
        sys.path.insert(0, str((ROOT / _path).resolve()))
VERSION = (ROOT / 'VERSION').read_text().strip()


def env(key, default=None):
    """This profile's setting, e.g. env('MODEL') reads CODEBUDDY_MODEL or AICOBOT_MODEL."""
    return os.environ.get(f'{ENV}_{key}', default)


def shown(path):
    """A path as written relative to the workspace, for messages."""
    try:
        return str(Path(path).relative_to(ROOT))
    except ValueError:
        return str(path)


def call(target, *args):
    """Run a profile hook named 'module:function'."""
    from importlib import import_module
    module, name = target.split(':', 1)
    return getattr(import_module(module), name)(*args)