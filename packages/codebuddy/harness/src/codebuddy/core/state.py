"""State & Context: where the agent's memory, tickets and scratch live."""
import os
import sqlite3
from contextlib import closing
from pathlib import Path

from codebuddy import ROOT, NAME, env


def home():
    return Path(env("DIR") or ROOT / ("." + NAME))


def memory_dir():
    return home() / "state" / "memory"


def scratch_dir():
    return home() / "state" / "scratch"


def artifacts_dir():
    return home() / "artifacts"


def database():
    return home() / "state" / (NAME + ".db")


def github_file():
    return home() / "state" / "github.json"


def make_folders():
    for path in (memory_dir(), scratch_dir(), artifacts_dir(), home() / "sandbox", home() / "corpus"):
        path.mkdir(parents=True, exist_ok=True)