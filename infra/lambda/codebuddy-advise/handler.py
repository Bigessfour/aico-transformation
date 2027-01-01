"""CodeBuddy advise Lambda — Julius harness via packages/codebuddy/python/advise.py + Bedrock."""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

# Layer paths when bundled by CDK (harness + workspace copied beside handler).
_REPO_PACKAGES = Path(__file__).resolve().parent / "packages" / "codebuddy"
if _REPO_PACKAGES.is_dir() and str(_REPO_PACKAGES) not in sys.path:
    sys.path.insert(0, str(_REPO_PACKAGES))

from python.advise import run_advise  # noqa: E402

MAX_TITLE = 500
MAX_BODY = 8000
MAX_LABELS = 20
MAX_LABEL_CHARS = 80
MAX_JSON_BYTES = 12000


def _allowed_origins() -> list[str]:
    raw = os.environ.get("ALLOWED_CORS_ORIGINS", "")
    return [s.strip() for s in raw.split(",") if s.strip()]


def _cors_headers(origin_header: str | None) -> dict[str, str]:
    allowed = _allowed_origins()
    origin = (origin_header or "").strip()
    allow_origin = origin if origin in allowed else (allowed[0] if allowed else "http://localhost:5173")
    return {
        "Access-Control-Allow-Origin": allow_origin,
        "Access-Control-Allow-Headers": "Authorization,Content-Type",
        "Access-Control-Allow-Methods": "POST,OPTIONS",
        "Vary": "Origin",
    }


def _json(status: int, body: object, origin: str | None) -> dict:
    return {
        "statusCode": status,
        "headers": {"Content-Type": "application/json", **_cors_headers(origin)},
        "body": json.dumps(body),
    }


def _validate(body: dict) -> tuple[bool, str | dict]:
    title = body.get("title")
    text = body.get("body")
    if not isinstance(title, str) or not title.strip():
        return False, "title is required."
    if not isinstance(text, str) or not text.strip():
        return False, "body is required."
    if len(title) > MAX_TITLE:
        return False, f"title exceeds {MAX_TITLE} characters."
    if len(text) > MAX_BODY:
        return False, f"body exceeds {MAX_BODY} characters."
    labels = body.get("labels")
    if labels is not None:
        if not isinstance(labels, list):
            return False, "labels must be an array of strings."
        if len(labels) > MAX_LABELS:
            return False, f"labels exceeds {MAX_LABELS} items."
        for label in labels:
            if not isinstance(label, str) or len(label) > MAX_LABEL_CHARS:
                return False, "labels must be strings within length limits."
    intent = body.get("intent")
    if intent is not None and intent not in ("chat", "ticket-advise", "user-story"):
        return False, "intent must be chat, ticket-advise, or user-story."
    return True, {
        "title": title.strip(),
        "body": text.strip(),
        "labels": labels,
        "intent": intent or "ticket-advise",
        "stream": bool(body.get("stream")),
        "messages": body.get("messages") if isinstance(body.get("messages"), list) else None,
    }


def _user_message(fields: dict) -> str:
    labels = fields.get("labels") or []
    extra = []
    for key in ("type", "status", "priority"):
        val = fields.get(key)
        if isinstance(val, str) and val.strip():
            extra.append(f"{key.capitalize()}: {val.strip()}")
    parts = [
        f"Title: {fields['title']}",
        *extra,
        f"Labels: {', '.join(labels) if labels else 'none'}",
        "",
        fields["body"],
    ]
    return "\n".join(parts)


def _bedrock_access_denied(err: BaseException) -> bool:
    msg = str(err).lower()
    return "accessdenied" in msg or "not authorized" in msg or "do not have access" in msg


def handler(event, context):
    origin = (event.get("headers") or {}).get("origin") or (event.get("headers") or {}).get("Origin")
    method = (event.get("requestContext") or {}).get("http", {}).get("method") or event.get("httpMethod", "POST")

    if method == "OPTIONS":
        return {"statusCode": 204, "headers": _cors_headers(origin), "body": ""}

    claims = ((event.get("requestContext") or {}).get("authorizer") or {}).get("jwt", {}).get("claims")
    if not claims or not claims.get("sub"):
        return _json(401, {"error": "Unauthorized — staff sign-in required."}, origin)

    raw_body = event.get("body") or ""
    if len(raw_body.encode("utf-8")) > MAX_JSON_BYTES:
        return _json(413, {"error": "Request body too large."}, origin)

    try:
        parsed = json.loads(raw_body or "{}")
    except json.JSONDecodeError:
        return _json(400, {"error": "Invalid JSON body."})

    if not isinstance(parsed, dict):
        return _json(400, {"error": "Request body must be a JSON object."})

    ok, result = _validate(parsed)
    if not ok:
        return _json(400, {"error": result})

    fields = result
    fields.update({k: parsed[k] for k in ("type", "status", "priority") if isinstance(parsed.get(k), str)})

    skill = "user-story" if fields["intent"] == "user-story" else "ticket-board"
    user_text = _user_message(fields)
    history = None
    if fields.get("messages"):
        history = [
            {"role": m.get("role"), "content": m.get("content")}
            for m in fields["messages"]
            if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str)
        ]

    try:
        if fields.get("stream"):
            # API Gateway HTTP API does not stream Lambda body chunks here; return full payload with flag.
            payload = run_advise(
                user_text=user_text,
                skill_name=skill,
                history=history,
                stream=False,
            )
            payload["streamDelivered"] = False
            return _json(200, payload, origin)

        payload = run_advise(user_text=user_text, skill_name=skill, history=history, stream=False)
        return _json(200, payload, origin)
    except Exception as err:
        print("codebuddy-advise error", err)
        if _bedrock_access_denied(err):
            return _json(
                503,
                {
                    "error": "CodeBuddy cannot access the Bedrock model. Enable Grok in the Bedrock console and redeploy IAM if needed.",
                },
                origin,
            )
        return _json(502, {"error": "CodeBuddy could not complete the request."})