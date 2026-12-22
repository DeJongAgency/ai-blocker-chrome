const params = new URLSearchParams(location.search);
const url = params.get("url") || ""; const host = params.get("host") || "";
document.getElementById("info").textContent = host + (url ? " — " + url : "");
document.getElementById("go").onclick = async () => { await chrome.runtime.sendMessage({type:"bypass", url}); location.href = url; };
document.getElementById("allow").onclick = async () => {
  const s = await chrome.storage.local.get({allowlist:[]}); if (!s.allowlist.includes(host)) s.allowlist.push(host);
  await chrome.storage.local.set({allowlist:s.allowlist}); await chrome.runtime.sendMessage({type:"bypass", url}); location.href = url;
};
