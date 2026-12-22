#!/usr/bin/env bash
# Headless functional test for the AI Content Blocker extension.
# Usage: CHROME_BIN=/path/to/chrome bash tests/run-headless-test.sh
# Serves the test pages over local HTTPS (Chrome HSTS-preloads google.com, so plain
# HTTP to a mapped google.com host can never work) and maps the test domains to
# 127.0.0.1 with --host-resolver-rules. Cert is self-signed; Chrome runs with
# --ignore-certificate-errors, which is fine for a local test rig only.
set -u
EXT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CHROME_BIN="${CHROME_BIN:-$(command -v google-chrome || command -v chromium || command -v chrome)}"
if [ -z "$CHROME_BIN" ]; then echo "FAIL: no Chrome/Chromium binary found (set CHROME_BIN)"; exit 2; fi
PORT=8901
WORK="$(mktemp -d)"
openssl req -x509 -newkey rsa:2048 -keyout "$WORK/key.pem" -out "$WORK/cert.pem" -days 2 -nodes \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:www.google.com,DNS:bestaianswers.com,DNS:localhost,IP:127.0.0.1" 2>/dev/null
python3 - "$PORT" "$EXT_DIR/tests" "$WORK/cert.pem" "$WORK/key.pem" << 'PY' &
import http.server, sys, functools, ssl
port, directory, cert, key = int(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/search"): self.path = "/search-mock.html"
        elif self.path.startswith("/boilerplate"): self.path = "/boilerplate.html"
        elif self.path.startswith("/clean") or self.path == "/": self.path = "/clean.html"
        return super().do_GET()
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=directory))
ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(cert, key); srv.socket = ctx.wrap_socket(srv.socket, server_side=True)
srv.serve_forever()
PY
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null; rm -rf "$WORK"' EXIT
sleep 1
run_case() {
  local name="$1" url="$2" expect="$3" forbid="${4:-}"
  local out profile
  profile="$(mktemp -d)"
  out=$("$CHROME_BIN" --headless=new --no-sandbox --disable-gpu \
    --user-data-dir="$profile" --ignore-certificate-errors --no-proxy-server \
    --disable-extensions-except="$EXT_DIR" --load-extension="$EXT_DIR" \
    --host-resolver-rules="MAP bestaianswers.com 127.0.0.1, MAP www.google.com 127.0.0.1" \
    --virtual-time-budget=8000 --dump-dom "$url" 2>/tmp/chrome-test-err.log)
  rm -rf "$profile"
  if echo "$out" | grep -q "$expect" && { [ -z "$forbid" ] || ! echo "$out" | grep -q "$forbid"; }; then
    echo "PASS: $name"
  else
    echo "FAIL: $name (expected '$expect'${forbid:+, forbidden '$forbid'})"
    echo "$out" | head -c 600; echo; echo "--- chrome stderr:"; grep -v dbus /tmp/chrome-test-err.log | head -c 600; echo
  fi
}
run_case "blocklisted domain -> interstitial" "https://bestaianswers.com:$PORT/" "Blocked: AI content farm"
run_case "boilerplate page -> banner + blur" "https://127.0.0.1:$PORT/boilerplate" "Possible AI-generated content blocked"
run_case "clean page -> nothing fires" "https://127.0.0.1:$PORT/clean" "Local News" "Possible AI-generated content blocked"
run_case "mock search -> slop tagged/dimmed" "https://www.google.com:$PORT/search?q=test" "AI slop"
