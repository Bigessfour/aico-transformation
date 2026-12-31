"""Small shared YAML reader for profile configuration."""
from pathlib import Path

def _uncomment(line):
    quote = None
    for i, ch in enumerate(line):
        if ch in "\"'" and quote in (None, ch):
            quote = None if quote else ch
        elif ch == "#" and quote is None:
            return line[:i]
    return line


def _scalar(text):
    text = text.strip()
    if text[:1] in "\"'" and text[-1:] == text[:1] and len(text) > 1:
        return text[1:-1]
    if text.startswith("[") and text.endswith("]"):
        return [_scalar(p) for p in text[1:-1].split(",") if p.strip()]
    if text in ("true", "false"):
        return text == "true"
    return int(text) if text.lstrip("-").isdigit() else text


def load(path):
    lines = [l.rstrip() for l in map(_uncomment, Path(path).read_text().splitlines()) if l.strip()]
    root = {}
    stack = [(-1, root)]
    for i, line in enumerate(lines):
        indent, text = len(line) - len(line.lstrip()), line.strip()
        while indent <= stack[-1][0]:
            stack.pop()
        parent = stack[-1][1]
        if text.startswith("- "):
            parent.append(_scalar(text[2:]))
            continue
        key, _, value = text.partition(":")
        if value.strip():
            parent[key.strip()] = _scalar(value)
            continue
        nxt = lines[i + 1].strip() if i + 1 < len(lines) else ""
        child = [] if nxt.startswith("- ") else {}
        parent[key.strip()] = child
        stack.append((indent, child))
    return root