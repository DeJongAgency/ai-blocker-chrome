# Security

## What this extension can see
Its content script runs on pages you visit so it can (a) check the page's domain against your blocklist/allowlist, (b) scan visible page text for boilerplate phrases, and (c) check Google search result domains. That means it *can* read visible page text — that is how content detection works. It does not read passwords or form fields, and it never sends page content anywhere.

## Where data lives
Only in `chrome.storage.local` / `chrome.storage.session` on your own machine: your settings, your blocklist/allowlist, a blocked-count, and a per-tab report for the popup. Nothing leaves the browser. There are no network requests, no analytics, no telemetry, and no remote code — no `eval`, no externally hosted scripts, no CDN assets. MV3's default content security policy is left intact.

## DOM safety
Text taken from a page or from storage is inserted only via `textContent` / DOM APIs. The source contains no `innerHTML` with untrusted strings, no `eval`, and no `document.write` (grep it and check).

## Permissions — why each one exists
- `storage` — save your settings, lists, and counts locally.
- `tabs` — the popup asks which site you're on; the background redirects a blocklisted tab to the interstitial.
- `webNavigation` — catch a navigation to a blocklisted domain before the page loads, and catch Google/Bing search navigations so the AI Overview kill can rewrite the URL (add `tbs=1` / `noAI=1`) before load. The rewrite happens locally in the service worker; the search URL is never sent anywhere by this extension.
- Host permission `<all_urls>` (content script) — content detection and search filtering have to run on the pages where slop appears; there is no narrower host set that covers "any article page". If you only want the domain layer, turn the other two layers off in the popup.

## Why not declarativeNetRequest for domain blocking?
A user's blocklist here is editable at runtime, supports an allowlist that always wins, and supports a one-time per-URL bypass from the interstitial. `webNavigation` carries that dynamic, per-user logic directly; static DNR rule sets do not map cleanly onto one-time bypasses. The trade-off is the `webNavigation` + `tabs` permissions above, and it is stated here so you can judge it.

## Threat model, in plain words
The main risk of any broad-host content script is the extension itself becoming an attack surface. This one keeps that surface small: no remote code to hijack, no network channel to exfiltrate through, no unsanitized DOM insertion for a malicious page to abuse, and no data store worth stealing (lists and counts only). A malicious page can at most trigger the same banner/blur any page can trigger.
