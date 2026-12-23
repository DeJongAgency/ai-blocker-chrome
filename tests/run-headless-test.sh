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
  -subj "/CN=localhost" -addext "subjectAltName=DNS:www.google.com,DNS:www.bing.com,DNS:bestaianswers.com,DNS:localhost,IP:127.0.0.1" 2>/dev/null
REQLOG="$WORK/requests.log" python3 - "$PORT" "$EXT_DIR/tests" "$WORK/cert.pem" "$WORK/key.pem" << 'PY' &
import http.server, sys, functools, ssl, os
port, directory, cert, key = int(sys.argv[1]), sys.argv[2], sys.argv[3], sys.argv[4]
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        with open(os.environ.get("REQLOG", "/dev/null"), "a") as f: f.write(self.path + "\n")
        if self.path.startswith("/search"):
            import html as _h
            with open(os.path.join(self.directory, "search-mock.html"), "rb") as f: body = f.read()
            echo = ("<div id='req-path'>" + _h.escape(self.path) + "</div>").encode()
            body = body.replace(b"</body>", echo + b"</body>")
            self.send_response(200); self.send_header("Content-Type", "text/html"); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        elif self.path.startswith("/hop"): self.path = "/hop.html"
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
touch "$WORK/requests.log"
sleep 1
run_case() {
  local name="$1" url="$2" expect="$3" forbid="${4:-}" ext="${5:-$EXT_DIR}"
  local out profile
  profile="$(mktemp -d)"
  out=$("$CHROME_BIN" --headless=new --no-sandbox --disable-gpu \
    --user-data-dir="$profile" --ignore-certificate-errors --no-proxy-server \
    --disable-extensions-except="$ext" --load-extension="$ext" \
    --host-resolver-rules="MAP bestaianswers.com 127.0.0.1, MAP www.google.com 127.0.0.1, MAP www.bing.com 127.0.0.1" \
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

# Layer 4: AI Overview kill — asserted on the server's request log: the
# rewritten URL is what the server actually receives. Navigation goes via
# hop.html so the service worker is awake (as in a real browser) before the
# search navigation happens.
hop() { echo "https://127.0.0.1:$PORT/hop?to=$(python3 -c "import urllib.parse,sys; print(urllib.parse.quote(sys.argv[1], safe=''))" "$1")"; }
run_nav_case() {
  local name="$1" url="$2" expect="$3" forbid="${4:-}" ext="${5:-$EXT_DIR}"
  local profile
  profile="$(mktemp -d)"
  : > "$WORK/requests.log"
  "$CHROME_BIN" --headless=new --no-sandbox --disable-gpu \
    --user-data-dir="$profile" --ignore-certificate-errors --no-proxy-server \
    --disable-extensions-except="$ext" --load-extension="$ext" \
    --host-resolver-rules="MAP bestaianswers.com 127.0.0.1, MAP www.google.com 127.0.0.1, MAP www.bing.com 127.0.0.1" \
    --virtual-time-budget=10000 --dump-dom "$url" > /dev/null 2>/tmp/chrome-test-err.log
  rm -rf "$profile"
  if grep -qF "$expect" "$WORK/requests.log" && { [ -z "$forbid" ] || ! grep -qF "$forbid" "$WORK/requests.log"; }; then
    echo "PASS: $name"
  else
    echo "FAIL: $name (expected request '$expect'${forbid:+, forbidden '$forbid'})"
    echo "--- requests seen:"; cat "$WORK/requests.log"
  fi
}
run_nav_case "google search -> tbs=1 added" "$(hop "https://www.google.com:$PORT/search?q=test")" "/search?q=test&tbs=1"
run_nav_case "bing search -> noAI=1 added" "$(hop "https://www.bing.com:$PORT/search?q=test")" "noAI=1"
run_nav_case "google search, user tbs kept" "$(hop "https://www.google.com:$PORT/search?q=test&tbs=lr")" "/search?q=test&tbs=lr" "tbs=1"
# Layer 4 OFF: a copy of the extension with the killOverviews default flipped
# to false (fresh profile = no stored setting, so the default is the toggle).
OFF_DIR="$(mktemp -d)/ext"; mkdir -p "$OFF_DIR"; cp -r "$EXT_DIR"/. "$OFF_DIR"/
sed -i 's/killOverviews: true/killOverviews: false/' "$OFF_DIR/defaults.js"
run_nav_case "google search, layer off -> no rewrite" "$(hop "https://www.google.com:$PORT/search?q=test")" "/search?q=test" "tbs=1" "$OFF_DIR"
run_nav_case "bing search, layer off -> no rewrite" "$(hop "https://www.bing.com:$PORT/search?q=test")" "/search?q=test" "noAI=1" "$OFF_DIR"
