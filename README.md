# AI Content Blocker (Chrome, Manifest V3)

Some knuckledragger on the internet said I'd be a national hero if I invented this.

Blocks AI-generated / AI-slop content in four independently toggleable layers. Local only: no network calls, no telemetry, no external dependencies.

## What it does
1. **Domain blocklist** — a curated starter list of AI content-farm domains (seeded from `defaults.js`, then stored in `chrome.storage`). Visiting one shows an interstitial: "Blocked: AI content farm", with an "Open anyway" one-time bypass.
2. **Page-content detection** — scans visible page text for high-confidence AI boilerplate markers in `patterns.js` (e.g. "As an AI language model", "As of my last knowledge update", "It's important to note that", "In today's fast-paced world", "delve into", stacked "furthermore"). Over the threshold (default score 3, in `defaults.js`), the article is blurred behind a warning banner with a "Show anyway" button. Matches are counted in the popup.
3. **Search-result filtering** — on Google Search, results on blocklisted domains are dimmed and tagged "AI slop", with a bar at the top and a Show hidden toggle.
4. **AI Overview kill (Google/Bing)** — rewrites Google and Bing search URLs before the page loads so the AI Overview never appears: Google searches get `tbs=1` added, Bing searches get `noAI=1` added. This is the approach pioneered by the EFF's [Just the Links](https://www.eff.org/deeplinks/2026/12/just-links-giving-you-control-over-ai-overviews) extension (source: [EFForg/just-the-links](https://github.com/EFForg/just-the-links)) — same parameters, reimplemented here in plain JS. Only fires on searches with a query, never overwrites a `tbs=` value you set yourself, and the allowlist wins here too: allowlist google.com or bing.com and their searches are left untouched. On by default; turn it off in the popup.

Popup: master on/off, per-layer toggles, blocked count for the current page and in total, and buttons to add the current site to the blocklist or allowlist. **Allowlist always wins over blocklist.**

## Install (Load unpacked)
1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and select this folder (`ai-blocker-extension`)
4. Pin the extension if you want the popup handy. No build step.

## Edit the lists
- **Blocklist / allowlist:** click the extension → "Edit lists (Options)", one domain per line, Save. Or use the popup's Block/Allow current site buttons.
- **Patterns / threshold:** edit `patterns.js` (phrases + weights) and `defaults.js` (`threshold`), then reload the extension on `chrome://extensions`.

## Limits (honest)
Detection is heuristic. It catches slop farms and boilerplate phrasing; it cannot prove authorship of arbitrary text, and determined AI text with the markers edited out will pass. False positives are possible on human pages that quote or discuss AI phrases — that's what Show anyway and the allowlist are for. The starter blocklist is a seed to edit, not a definitive verdict on any domain.

## Permissions
- `storage` — save your settings, lists, and counts locally.
- `tabs` — popup shows the current site; background redirects blocklisted tabs to the interstitial.
- `webNavigation` — catch navigations to blocklisted domains before load, and rewrite Google/Bing search URLs for the AI Overview kill.
- `<all_urls>` host permission — the content script must run on article pages and Google search to detect/filter; see SECURITY.md for the full reasoning, including why domain blocking uses webNavigation instead of declarativeNetRequest.

## Security
See [SECURITY.md](SECURITY.md). Short version: no network requests, no telemetry, no remote code, data only in chrome.storage.local, page/storage text inserted via textContent only.

## Support

This is free software, built and given away. If it saved you some sanity and you want to throw something in the hat: [PayPal — paypal.me/JohnHenryUS](https://paypal.me/JohnHenryUS)

## License
Apache License 2.0 — see [LICENSE](LICENSE). Copyright 2026 John Henry DeJong.
