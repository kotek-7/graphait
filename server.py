import json
import os
import subprocess
import tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", 4371))
BIND = os.environ.get("GRAPHAIT_BIND", "127.0.0.1")
PEER = os.environ.get("GRAPHAIT_PEER")


class GraphServer(ThreadingHTTPServer):
    def verify_request(self, request, address):
        return PEER is None or address[0] in {PEER, BIND}



class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        files = {"/": ("index.html", "text/html"), "/app.js": ("app.js", "text/javascript"), "/style.css": ("style.css", "text/css")}
        for asset in ("artifact.js", "answer.js", "vendor/markdown-it-15.0.3/markdown-it.mjs"):
            files["/" + asset] = (asset, "text/javascript")
        if self.path == "/?history=1":
            self.path = "/"
        if self.path == "/history.json" and (ROOT / ".local/history.json").is_file():
            files[self.path] = (".local/history.json", "application/json")
        if self.path not in files:
            return self.send_error(404)
        name, mime = files[self.path]
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.end_headers()
        self.wfile.write((ROOT / name).read_bytes())

    def do_POST(self):
        if self.path not in {"/generate", "/artifact"} or self.headers.get("Host") not in {f"localhost:{PORT}", f"127.0.0.1:{PORT}", f"{BIND}:{PORT}"}:
            return self.send_error(403)
        origin = self.headers.get("Origin")
        if origin and origin != "http://" + self.headers["Host"]:
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 262144 or self.headers.get_content_type() != "application/json":
                raise ValueError
            data = json.loads(self.rfile.read(size))
            prompt = ("対象ノードまでの会話をもとに、日本語の設計文書を作成してください。"
                      if self.path == "/artifact" else data["instruction"])
            parents = data["context"]
            if not isinstance(prompt, str) or not prompt.strip() or not isinstance(parents, list):
                raise ValueError
            guidance = "あなたは設計相談の相手です。ツールを使わず、次の指示に日本語で簡潔に回答してください。context は参照用の過去の指示と回答です。mention は今回明示的に選ばれた過去の回答の再掲です。その内容を踏まえて今回の指示に答えてください。"
            if self.path == "/artifact":
                guidance = ("context は親から子の順に並んだ指示と回答です。最後が対象ノードです。"
                            "parents は参照元の ID です。各枝の決定を反映し、後の修正を優先してください。"
                            "会話に基づき、目的と決定した仕様を具体的に記述し、未決事項は確定事項と区別してください。"
                            "ツールを使わず、設計文書の本文のみを Markdown で返してください。")
            question = guidance + "\n" + json.dumps({"context": parents, "instruction": prompt}, ensure_ascii=False)
            with tempfile.TemporaryDirectory() as directory:
                answer = Path(directory) / "answer"
                subprocess.run(["codex", "exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check", "-s", "read-only", "-o", str(answer), "-"], cwd=directory, input=question, text=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True, timeout=150)
                result = answer.read_text().strip()
                if not result:
                    raise ValueError
            status, body = 200, {"output": result}
        except (ValueError, KeyError, TypeError):
            status, body = 400, {"error": "指示を読み取れませんでした。入力内容を確認して、もう一度送信してください。"}
        except (OSError, subprocess.SubprocessError):
            status, body = 502, {"error": "回答を取得できませんでした。接続と Codex のログイン状態を確認して、もう一度送信してください。"}
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())


if __name__ == "__main__":
    if BIND != "127.0.0.1" and not PEER:
        raise SystemExit("Set GRAPHAIT_PEER to the client IP for remote access.")
    GraphServer((BIND, PORT), Handler).serve_forever()
