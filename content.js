(async function () {
  const defaults = (typeof AI_BLOCKER_DEFAULTS !== "undefined") ? AI_BLOCKER_DEFAULTS : { enabled:true, blockDomains:true, detectContent:true, filterSearch:true, killOverviews:true, threshold:3, blocklist:[], allowlist:[] };
  const s = await chrome.storage.local.get(defaults);
  const settings = { ...defaults, ...s };
  if (!settings.enabled) return;
  const host = location.hostname.replace(/^www\./, "");
  const listed = (h, list) => list.some(d => h === d || h.endsWith("." + d));
  if (listed(host, settings.allowlist)) return;

  let pageBlockedCount = 0;
  let matches = [];

  // Layer 3: Google search filtering
  const isGoogleSearch = /(^|\.)google\./.test(location.hostname) && location.pathname === "/search";
  if (isGoogleSearch && settings.filterSearch) {
    let hidden = 0;
    const results = document.querySelectorAll("div.g, div.MjjYud, div[data-hveid]");
    results.forEach(block => {
      const a = block.querySelector("a[href^='http']");
      if (!a) return;
      let h = ""; try { h = new URL(a.href).hostname.replace(/^www\./, ""); } catch {}
      if (h && listed(h, settings.blocklist) && !listed(h, settings.allowlist)) {
        block.classList.add("ai-blocker-dim");
        block.dataset.aiBlockerHidden = "1";
        if (!block.querySelector(".ai-blocker-tag")) {
          const tag = document.createElement("span"); tag.className = "ai-blocker-tag"; tag.textContent = "AI slop — " + h; block.prepend(tag);
        }
        hidden++;
      }
    });
    if (hidden > 0) {
      pageBlockedCount += hidden;
      const bar = document.createElement("div"); bar.className = "ai-blocker-search-bar";
      const barText = document.createElement("span"); barText.textContent = hidden + " AI slop result(s) filtered ";
      bar.appendChild(barText);
      const btn = document.createElement("button"); btn.textContent = "Show hidden";
      btn.onclick = () => {
        const off = document.body.classList.toggle("ai-blocker-show-hidden");
        btn.textContent = off ? "Hide again" : "Show hidden";
      };
      bar.appendChild(btn); document.body.prepend(bar);
    }
    chrome.runtime.sendMessage({ type: "pageReport", blocked: hidden>0, count: hidden, kind: "search", matches: [] });
    return; // don't run article detection on SERPs
  }

  // Layer 1 fallback: the background webNavigation redirect is primary, but it
  // can lose a race against a fast-loading page. If we loaded on a blocklisted
  // domain anyway, cover the page with the interstitial here.
  if (settings.blockDomains && listed(host, settings.blocklist)) {
    const original = document.body.cloneNode(true);
    document.body.replaceChildren();
    const wrap = document.createElement("div"); wrap.className = "ai-blocker-interstitial";
    const h = document.createElement("h1"); h.textContent = "Blocked: AI content farm";
    const info = document.createElement("p");
    info.textContent = host + " is on your AI Content Blocker blocklist.";
    const openBtn = document.createElement("button"); openBtn.textContent = "Open anyway (one time)";
    openBtn.onclick = async () => {
      await chrome.runtime.sendMessage({ type: "bypass", url: location.href });
      document.body.replaceChildren(...original.childNodes);
    };
    wrap.append(h, info, openBtn); document.body.appendChild(wrap);
    chrome.runtime.sendMessage({ type: "pageReport", blocked: true, count: 1, kind: "domain", matches: [] });
    return;
  }
  // Layer 2: content detection
  if (!settings.detectContent) return;
  const text = (document.body ? document.body.innerText : "").toLowerCase();
  if (!text) return;
  let score = 0;
  for (const p of AI_BLOCKER_PATTERNS) {
    const count = text.split(p.text).length - 1;
    if (count > 0) { score += p.weight * Math.min(count, 3); matches.push({ pattern: p.text, count, weight: p.weight }); }
  }
  for (const st of (typeof AI_BLOCKER_STACKED !== "undefined" ? AI_BLOCKER_STACKED : [])) {
    const count = text.split(st.text).length - 1;
    if (count >= st.minCount) { score += st.weight; matches.push({ pattern: st.text + " (stacked x"+count+")", count, weight: st.weight }); }
  }
  const threshold = settings.threshold || 3;
  if (score >= threshold) {
    pageBlockedCount = 1;
    const target = document.querySelector("article") || document.querySelector("main") || document.body;
    target.classList.add("ai-blocker-blur");
    const banner = document.createElement("div"); banner.className = "ai-blocker-banner";
    const heading = document.createElement("strong"); heading.textContent = "Possible AI-generated content blocked";
    const detail = document.createElement("span");
    detail.textContent = "Score " + score + " (threshold " + threshold + "). Matches: " + matches.map(m => m.pattern + " x" + m.count).join(", ");
    banner.append(heading, document.createElement("br"), detail, document.createElement("br"));
    const btn = document.createElement("button"); btn.textContent = "Show anyway";
    btn.onclick = () => { target.classList.remove("ai-blocker-blur"); banner.remove(); };
    banner.appendChild(btn); document.body.prepend(banner);
  }
  chrome.runtime.sendMessage({ type: "pageReport", blocked: score>=threshold, count: pageBlockedCount, kind: "content", score, matches });
})();
