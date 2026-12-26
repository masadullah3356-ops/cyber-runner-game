"""Zero-dependency local server for 3D Neon Cyber Runner.

Serves the game on http://127.0.0.1:5500 and automatically overwrites
scores.csv in the Session-08 folder whenever a game finishes.
Uses only Python's built-in standard library (no pip installs).
"""

import csv
import json
import os
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOST = "127.0.0.1"
PORT = 5500
BASE_DIR = Path(__file__).resolve().parent
TARGET_CSV = Path(
    r"D:\Classes\AI for young\AI for young\Session-08-High-Scores-Pandas-Leaderboard-and-Deploy\scores.csv"
)


class GameServerHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def _send_json(self, status_code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/api/csv-status":
            self._send_json(
                200,
                {
                    "ok": True,
                    "path": str(TARGET_CSV),
                    "exists": TARGET_CSV.exists(),
                },
            )
            return
        super().do_GET()

    def do_POST(self):
        if self.path.split("?", 1)[0] != "/api/save-scores":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(content_length)
            payload = json.loads(raw_body.decode("utf-8"))
            games = payload.get("games", [])
            if not isinstance(games, list):
                self._send_json(400, {"ok": False, "error": "Expected 'games' list"})
                return

            TARGET_CSV.parent.mkdir(parents=True, exist_ok=True)
            tmp_path = TARGET_CSV.with_suffix(".csv.tmp")
            with open(tmp_path, "w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f)
                writer.writerow(["player", "speed", "score", "date"])
                for row in games:
                    if not isinstance(row, dict):
                        continue
                    writer.writerow(
                        [
                            row.get("player", ""),
                            row.get("speed", ""),
                            row.get("score", ""),
                            row.get("date", ""),
                        ]
                    )
            os.replace(tmp_path, TARGET_CSV)

            self._send_json(
                200,
                {"ok": True, "path": str(TARGET_CSV), "rows": len(games)},
            )
        except Exception as exc:
            self._send_json(500, {"ok": False, "error": str(exc)})

    def log_message(self, format, *args):
        # Keep console output clean (skip repetitive static asset logs)
        if "/api/" in (args[0] if args else ""):
            super().log_message(format, *args)


def main():
    url = f"http://{HOST}:{PORT}/index.html"
    server = ThreadingHTTPServer((HOST, PORT), GameServerHandler)
    print("3D Neon Cyber Runner Server Running")
    print(f"  Game URL   : {url}")
    print(f"  Auto-Save  : {TARGET_CSV}")
    print("  Press Ctrl+C to stop.\n")
    if "--open" in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer stopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
