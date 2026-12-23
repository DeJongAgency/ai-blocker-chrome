
(async function(){
  const s = await chrome.storage.local.get(AI_BLOCKER_DEFAULTS);
  const settings = {...AI_BLOCKER_DEFAULTS,...s};
  for (const id of ["enabled","blockDomains","detectContent","filterSearch","killOverviews"]) {
    const el=document.getElementById(id); el.checked=!!settings[id];
    el.onchange=()=>chrome.storage.local.set({[id]:el.checked});
  }
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  let host=""; try{host=new URL(tab.url).hostname.replace(/^www\./,"");}catch{}
  document.getElementById("host").textContent = host ? "Current site: "+host : "";
  const report = tab ? await chrome.runtime.sendMessage({type:"getTabReport",tabId:tab.id}) : null;
  const onPage = report ? (report.count||0) : 0;
  document.getElementById("counts").textContent = `Blocked on this page: ${onPage} · Total blocked: ${settings.totalBlocked||0}` + (report&&report.matches&&report.matches.length?` · Matches: ${report.matches.map(m=>m.pattern).join(", ")}`:"");
  async function add(listName){
    const cur=await chrome.storage.local.get({[listName]:[]}); const list=cur[listName]||[];
    if(host && !list.includes(host)) list.push(host); await chrome.storage.local.set({[listName]:list});
  }
  document.getElementById("addBlock").onclick=()=>add("blocklist");
  document.getElementById("addAllow").onclick=()=>add("allowlist");
  document.getElementById("options").onclick=()=>chrome.runtime.openOptionsPage();
})();
