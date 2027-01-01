import base64
import json
import os
import shutil
import subprocess
import sys
import tempfile
import textwrap
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[2]
# Mirror the Lambda bundle layout: handler.py beside packages/codebuddy.
BUNDLE = Path(tempfile.mkdtemp(prefix="codebuddy-test-"))
shutil.copy(ROOT / "infra/lambda/codebuddy-advise/handler.py", BUNDLE / "handler.py")
(BUNDLE / "packages").mkdir()
os.symlink(ROOT / "packages/codebuddy", BUNDLE / "packages/codebuddy")
sys.path.insert(0, str(BUNDLE))
os.environ["ALLOWED_CORS_ORIGINS"] = "https://preview.example.com,http://localhost:5173"

import handler  # noqa: E402

ORIGIN = "https://preview.example.com"


def tearDownModule():
    shutil.rmtree(BUNDLE, ignore_errors=True)


def event(body=None, *, raw=None, auth=True):
    if body is None and raw is None:
        body = {
            "title": "Kanban",
            "body": "Summarize what is blocked on the board.",
            "labels": [],
            "intent": "chat",
            "stream": True,
            "messages": [],
        }
    request_context = {"http": {"method": "POST"}}
    if auth:
        request_context["authorizer"] = {"jwt": {"claims": {"sub": "staff-user"}}}
    return {
        "headers": {"origin": ORIGIN},
        "requestContext": request_context,
        "body": raw if raw is not None else json.dumps(body),
    }


class HandlerTests(unittest.TestCase):
    def assertResponse(self, response, status):
        self.assertEqual(response["statusCode"], status, response)
        self.assertEqual(response["headers"]["Access-Control-Allow-Origin"], ORIGIN)
        self.assertEqual(response["headers"]["Content-Type"], "application/json")
        body = json.loads(response["body"])
        if status >= 400:
            self.assertIsInstance(body.get("error"), str)
            self.assertTrue(body["error"])
        return body

    def test_normal_prompt_returns_answer(self):
        with mock.patch.object(handler, "run_advise", return_value={"plan": "Review the board.", "actions": []}) as run:
            body = self.assertResponse(handler.handler(event(), None), 200)
        self.assertEqual(body["plan"], "Review the board.")
        self.assertFalse(body["streamDelivered"])
        self.assertEqual(run.call_args.kwargs["skill_name"], "ticket-board")

    def test_every_error_has_cors_and_json(self):
        cases = [
            (event(auth=False), 401),
            (event(raw="{bad"), 400),
            (event(raw="[]"), 400),
            (event(body={"title": "", "body": "hello"}), 400),
            (event(body={"title": "x", "body": "hello", "intent": "unknown"}), 400),
            (event(raw="x" * 12001), 413),
            ({**event(), "isBase64Encoded": True, "body": "not base64!"}, 400),
            ({**event(), "requestContext": {"http": "bad"}}, 500),
            (dict(event(), requestContext={"http": {"method": "GET"}}), 405),
        ]
        with mock.patch.object(handler.traceback, "print_exc"):
            for request, status in cases:
                with self.subTest(status=status, body=str(request.get("body"))[:40]):
                    self.assertResponse(handler.handler(request, None), status)

    def test_base64_body(self):
        request = event()
        request["body"] = base64.b64encode(request["body"].encode()).decode()
        request["isBase64Encoded"] = True
        with mock.patch.object(handler, "run_advise", return_value={"plan": "ok"}):
            self.assertResponse(handler.handler(request, None), 200)

    def test_backend_failures(self):
        class ReadTimeoutError(Exception):
            pass

        cases = [
            (OSError(30, "Read-only file system"), 502),
            (RuntimeError("AccessDenied"), 503),
            (ReadTimeoutError("read timed out"), 504),
        ]
        for error, status in cases:
            with self.subTest(error=str(error)), mock.patch("builtins.print"):
                with mock.patch.object(handler, "run_advise", side_effect=error):
                    self.assertResponse(handler.handler(event(), None), status)

    def test_unserializable_response_is_json_error(self):
        with mock.patch.object(handler.traceback, "print_exc"):
            with mock.patch.object(handler, "run_advise", return_value={"plan": object()}):
                self.assertResponse(handler.handler(event(), None), 502)

    def test_deadline_returns_timeout(self):
        def slow(**kwargs):
            time.sleep(2)
            return {"plan": "late"}

        with mock.patch.object(handler, "REQUEST_DEADLINE_SECONDS", 0.05), mock.patch("builtins.print"):
            with mock.patch.object(handler, "run_advise", side_effect=slow):
                body = self.assertResponse(handler.handler(event(), None), 504)
        self.assertEqual(body["code"], "timeout")

    def test_preflight_and_untrusted_origin(self):
        preflight = handler.handler({"headers": {"Origin": ORIGIN}, "httpMethod": "OPTIONS"}, None)
        self.assertEqual(preflight["statusCode"], 204)
        self.assertEqual(preflight["headers"]["Access-Control-Allow-Origin"], ORIGIN)
        request = event()
        request["headers"] = {"origin": "https://untrusted.example.com"}
        request["requestContext"].pop("authorizer")
        self.assertResponse(handler.handler(request, None), 401)

    @unittest.skipIf(hasattr(os, "geteuid") and os.geteuid() == 0, "root can write to read-only directories")
    def test_lambda_uses_writable_copy_of_read_only_workspace(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            bundle = tmp / "bundle"
            bundle.mkdir()
            shutil.copy(ROOT / "infra/lambda/codebuddy-advise/handler.py", bundle / "handler.py")
            package = bundle / "packages/codebuddy"
            package.mkdir(parents=True)
            for name in ("python", "harness", "workspace"):
                shutil.copytree(ROOT / "packages/codebuddy" / name, package / name,
                                ignore=shutil.ignore_patterns("__pycache__"))
            shutil.rmtree(package / "workspace/configs/csv", ignore_errors=True)
            runtime_tmp = tmp / "tmp"
            runtime_tmp.mkdir()
            script = textwrap.dedent("""
                import json, sys, types
                import handler
                from pathlib import Path

                def fake_converse(config, messages, json_output=False, max_tokens=2048):
                    return {"role": "assistant", "content": "Test answer from the model."}, {"model": config.get("model")}

                handler_pkg = Path(handler.__file__).parent / "packages/codebuddy"
                sys.path.insert(0, str(handler_pkg))
                from python import advise
                advise._setup_paths()
                import codebuddy
                bedrock = types.ModuleType("codebuddy.bedrock")
                bedrock.converse_messages = fake_converse
                sys.modules["codebuddy.bedrock"] = bedrock
                codebuddy.bedrock = bedrock
                request = json.loads(sys.argv[1])
                response = handler.handler(request, None)
                print(json.dumps({"response": response, "root": str(codebuddy.ROOT)}))
            """)
            paths = [bundle, *bundle.rglob("*")]
            for path in paths:
                path.chmod(0o555 if path.is_dir() else 0o444)
            try:
                env = dict(os.environ, AWS_LAMBDA_FUNCTION_NAME="test", TMPDIR=str(runtime_tmp),
                           PYTHONDONTWRITEBYTECODE="1")
                for key in ("CODEBUDDY_WORKSPACE", "CODEBUDDY_DIR"):
                    env.pop(key, None)
                proc = subprocess.run([sys.executable, "-c", script, json.dumps(event())],
                                      cwd=bundle, env=env, text=True, capture_output=True, timeout=20)
                self.assertEqual(proc.returncode, 0, proc.stderr)
                lines = [line for line in proc.stdout.splitlines() if line.startswith("{")]
                self.assertTrue(lines, proc.stdout + proc.stderr)
                result = json.loads(lines[-1])
                self.assertResponse(result["response"], 200)
                self.assertEqual(json.loads(result["response"]["body"])["plan"], "Test answer from the model.")
                self.assertEqual(Path(result["root"]), (runtime_tmp / "codebuddy-workspace").resolve())
                self.assertTrue((runtime_tmp / "codebuddy-workspace/configs/csv/skills.csv").is_file())
                self.assertFalse((package / "workspace/configs/csv").exists())
            finally:
                for path in paths:
                    path.chmod(0o755 if path.is_dir() else 0o644)


if __name__ == "__main__":
    unittest.main()

