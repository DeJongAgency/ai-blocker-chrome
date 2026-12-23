# Tests (dev material, not part of the extension runtime)

Static test pages for manual / headless verification:
- `boilerplate.html` — stuffed with AI boilerplate phrases; the content-detection banner must fire and blur the article.
- `clean.html` — ordinary human text; nothing must fire.
- `search-mock.html` — mock Google-style results (`div.g` blocks). Serve it at a `google.*` host under `/search` (see `run-headless-test.sh`) to exercise search filtering: the `bestaianswers.com` result (on the default blocklist) must be dimmed/tagged "AI slop", the other must not.
- `run-headless-test.sh` — loads the unpacked extension in headless Chrome against a local server and reports pass/fail per case. Requires a Chrome/Chromium binary; set `CHROME_BIN` if not on PATH.
- `hop.html` — navigation helper for the layer-4 (AI Overview kill) cases. Headless Chrome's first navigation can outrun the extension service worker's listener registration, so layer-4 cases load `hop.html` first (its content-script report wakes the service worker, as any real page does) and then hop to the Google/Bing search URL. Those cases are asserted on the test server's request log: the rewritten URL (`tbs=1` / `noAI=1`) is what the server actually receives. The "layer off" cases load a copy of the extension with the `killOverviews` default flipped to false.
