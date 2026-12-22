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

chrome.webNavigation.onBeforeNavigate.addListener((details) => {
  if (details.frameId !== 0) return;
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
