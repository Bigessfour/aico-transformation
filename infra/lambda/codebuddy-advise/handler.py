"""CodeBuddy advise Lambda — Julius harness via packages/codebuddy/python/advise.py + Bedrock."""
from __future__ import annotations

import base64
import json
import os
import signal
import sys
import threading
import time
import traceback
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
REQUEST_DEADLINE_SECONDS = 25
TIMEOUT_MESSAGE = "CodeBuddy took too long to respond. Please try again."


class _DeadlineExceeded(BaseException):
    # BaseException prevents nested harness error handling from swallowing the deadline.
    pass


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


def _is_timeout(err: BaseException) -> bool:
    seen = set()
    current = err
    while current is not None and id(current) not in seen:
        seen.add(id(current))
        if isinstance(current, (TimeoutError, _DeadlineExceeded)):
            return True
        if type(current).__name__ in ("ReadTimeoutError", "ConnectTimeoutError"):
            return True
        current = current.__cause__ or current.__context__
    return False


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


def _origin(event) -> str | None:
    if not isinstance(event, dict):
        return None
    headers = event.get("headers")
    if not isinstance(headers, dict):
        return None
    for key, value in headers.items():
        if isinstance(key, str) and key.lower() == "origin" and isinstance(value, str):
            return value
    return None


def handler(event, context):
    """Ensure every response, including unexpected failures, is JSON with CORS headers."""
    origin = _origin(event)
    use_alarm = threading.current_thread() is threading.main_thread() and hasattr(signal, "setitimer")
    previous = None

    def expire(signum, frame):
        raise _DeadlineExceeded()

    try:
        if not isinstance(event, dict):
            return _json(400, {"error": "Invalid request event."}, origin)
        event = dict(event)
        method = ((event.get("requestContext") or {}).get("http") or {}).get("method") or event.get("httpMethod", "POST")
        if method not in ("POST", "OPTIONS"):
            return _json(405, {"error": "Method not allowed. Use POST."}, origin)

        deadline = float(REQUEST_DEADLINE_SECONDS)
        if context is not None and hasattr(context, "get_remaining_time_in_millis"):
            deadline = min(deadline, max(0.1, context.get_remaining_time_in_millis() / 1000 - 2))
        if use_alarm:
            previous = signal.signal(signal.SIGALRM, expire)
            signal.setitimer(signal.ITIMER_REAL, deadline)
        if event.get("isBase64Encoded") and event.get("body"):
            try:
                event["body"] = base64.b64decode(event["body"], validate=True).decode("utf-8")
            except (ValueError, TypeError, UnicodeDecodeError):
                return _json(400, {"error": "Invalid base64 request body."}, origin)
        if event.get("body") is not None and not isinstance(event.get("body"), str):
            return _json(400, {"error": "Invalid request body."}, origin)
        response = _handle(event, context)
        return response
    except _DeadlineExceeded:
        print("codebuddy-advise error: request deadline exceeded")
        return _json(504, {"error": TIMEOUT_MESSAGE, "code": "timeout"}, origin)
    except Exception:
        traceback.print_exc()
        return _json(500, {"error": "CodeBuddy could not complete the request."}, origin)
    finally:
        if use_alarm and previous is not None:
            signal.setitimer(signal.ITIMER_REAL, 0)
            signal.signal(signal.SIGALRM, previous)



def _emit_usage_metric(
    *,
    model: str,
    intent: str,
    status_code: int,
    latency_ms: int,
    usage: dict | None = None,
    estimated_cost_usd: float = 0.0,
    error_code: str | None = None,
) -> None:
    u = usage or {}
    in_tok = int(u.get("inputTokens") or 0)
    out_tok = int(u.get("outputTokens") or 0)
    tot_tok = int(u.get("totalTokens") or (in_tok + out_tok))
    is_err = 1 if status_code >= 400 else 0
    record = {
        "_aws": {
            "Timestamp": int(time.time() * 1000),
            "CloudWatchMetrics": [
                {
                    "Namespace": "AICO/CodeBuddy",
                    "Dimensions": [["Model", "Intent"]],
                    "Metrics": [
                        {"Name": "Requests", "Unit": "Count"},
                        {"Name": "Errors", "Unit": "Count"},
                        {"Name": "LatencyMs", "Unit": "Milliseconds"},
                        {"Name": "InputTokens", "Unit": "Count"},
                        {"Name": "OutputTokens", "Unit": "Count"},
                        {"Name": "TotalTokens", "Unit": "Count"},
                        {"Name": "EstimatedCostUsd", "Unit": "None"},
                    ],
                }
            ],
        },
        "event": "codebuddy_advise",
        "Model": model or "unknown",
        "Intent": intent or "unknown",
        "statusCode": status_code,
        "ok": is_err == 0,
        "Requests": 1,
        "Errors": is_err,
        "LatencyMs": int(latency_ms),
        "InputTokens": in_tok,
        "OutputTokens": out_tok,
        "TotalTokens": tot_tok,
        "EstimatedCostUsd": float(estimated_cost_usd),
    }
    if error_code:
        record["errorCode"] = error_code
    print(json.dumps(record))

def _handle(event, context):
    origin = _origin(event)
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
        return _json(400, {"error": "Invalid JSON body."}, origin)

    if not isinstance(parsed, dict):
        return _json(400, {"error": "Request body must be a JSON object."}, origin)

    ok, result = _validate(parsed)
    if not ok:
        return _json(400, {"error": result}, origin)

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

    t0 = time.perf_counter()
    model_id = os.environ.get("BEDROCK_MODEL_ID", "us.xai.grok-4.7")
    intent = fields.get("intent") or "ticket-advise"
    try:
        payload = run_advise(
            user_text=user_text,
            skill_name=skill,
            history=history,
            stream=False,
        )
        if fields.get("stream"):
            payload["streamDelivered"] = False
        latency_ms = int(payload.get("latencyMs") or round((time.perf_counter() - t0) * 1000))
        _emit_usage_metric(
            model=str(payload.get("model") or model_id),
            intent=intent,
            status_code=200,
            latency_ms=latency_ms,
            usage=payload.get("usage"),
            estimated_cost_usd=float(payload.get("estimatedCostUsd") or 0.0),
        )
        return _json(200, payload, origin)
    except Exception as err:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        print("codebuddy-advise error", type(err).__name__)
        if _bedrock_access_denied(err):
            _emit_usage_metric(model=model_id, intent=intent, status_code=503, latency_ms=latency_ms, error_code="bedrock_access_denied")
            return _json(
                503,
                {
                    "error": "CodeBuddy cannot access the Bedrock model. Enable Grok in the Bedrock console and redeploy IAM if needed.",
                },
                origin,
            )
        if _is_timeout(err):
            _emit_usage_metric(model=model_id, intent=intent, status_code=504, latency_ms=latency_ms, error_code="timeout")
            return _json(504, {"error": TIMEOUT_MESSAGE, "code": "timeout"}, origin)
        _emit_usage_metric(model=model_id, intent=intent, status_code=502, latency_ms=latency_ms, error_code=type(err).__name__)
        return _json(502, {"error": "CodeBuddy could not complete the request."}, origin)
