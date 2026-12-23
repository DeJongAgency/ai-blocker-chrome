// AI Content Blocker — service worker.
// Domain blocking: settings are cached in memory (kept current via
// storage.onChanged) so the webNavigation listener can decide and redirect
// without waiting on an async storage read while the page is already loading.
importScripts("patterns.js", "defaults.js");

let cache = { ...AI_BLOCKER_DEFAULTS };
chrome.storage.local.get(AI_BLOCKER_DEFAULTS).then((s) => { cache = { ...AI_BLOCKER_DEFAULTS, ...s }; });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  for (const [key, change] of Object.entries(changes)) cache[key] = change.newValue;
});

function hostOf(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }
function listed(host, list) { return (list || []).some((d) => host === d || host.endsWith("." + d)); }

async function incrementTotal(n) {
  const { totalBlocked = 0 } = await chrome.storage.local.get({ totalBlocked: 0 });
  await chrome.storage.local.set({ totalBlocked: totalBlocked + n });
}

chrome.runtime.onInstalled.addListener(async () => {
  const cur = await chrome.storage.local.get(null);
  if (!cur.blocklist) await chrome.storage.local.set(AI_BLOCKER_DEFAULTS);
});

// Layer 4: AI Overview kill (Google/Bing), the EFF "Just the Links" approach
// (https://www.eff.org/deeplinks/2026/12/just-links-giving-you-control-over-ai-overviews).
// Rewrite the search URL before load: Google gets tbs=1 added, Bing gets
// noAI=1 added — the parameters EFF's extension uses (their DNR rules:
// src/dnr/google-tbs1.json and src/dnr/bing.json in EFForg/just-the-links).
// Only fires when a q= query is present and the parameter is not already in
// the URL (an existing tbs= value is the user's own choice — left alone).
// Allowlist wins here too: an allowlisted google.com/bing.com is not rewritten.
// Runs on the webNavigation + tabs permissions the extension already holds.
function overviewRewrite(url) {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.pathname !== "/search") return null;
  if (!u.searchParams.has("q")) return null;
  const host = u.hostname.replace(/^www\./, "");
  if (listed(host, cache.allowlist)) return null;
  if (host === "google.com" && !u.searchParams.has("tbs")) {
    u.searchParams.set("tbs", "1");
    return u.toString();
  }
  if (host === "bing.com" && !u.searchParams.has("noAI")) {
    u.searchParams.set("noAI", "1");
    return u.toString();
  }
  return null;
}

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0) return;
  if (cache.enabled && cache.killOverviews) {
    const rewritten = overviewRewrite(details.url);
    if (rewritten && rewritten !== details.url) {
      chrome.tabs.update(details.tabId, { url: rewritten });
      return;
    }
  }
  if (!cache.enabled || !cache.blockDomains) return;
  const host = hostOf(details.url);
  if (!host || listed(host, cache.allowlist) || !listed(host, cache.blocklist)) return;
  chrome.storage.session.get({ bypass: [] }).then((sess) => {
    if (sess.bypass.includes(details.url)) return;
    const target = chrome.runtime.getURL("blocked.html") +
      "?url=" + encodeURIComponent(details.url) + "&host=" + encodeURIComponent(host);
    chrome.tabs.update(details.tabId, { url: target });
    incrementTotal(1);
  });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === "pageReport" && sender.tab) {
      const key = "tab_" + sender.tab.id;
      await chrome.storage.session.set({ [key]: msg });
      if (msg.blocked) await incrementTotal(msg.count || 1);
      sendResponse({ ok: true });
    } else if (msg.type === "getTabReport" && msg.tabId != null) {
      const key = "tab_" + msg.tabId;
      const data = await chrome.storage.session.get(key);
      sendResponse(data[key] || null);
    } else if (msg.type === "bypass") {
      const sess = await chrome.storage.session.get({ bypass: [] });
      sess.bypass.push(msg.url);
      await chrome.storage.session.set({ bypass: sess.bypass });
      sendResponse({ ok: true });
    } else { sendResponse({ ok: true }); }
  })();
  return true;
});
