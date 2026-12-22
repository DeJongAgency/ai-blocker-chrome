
(async function(){
  const s=await chrome.storage.local.get(AI_BLOCKER_DEFAULTS);
  document.getElementById("blocklist").value=(s.blocklist||[]).join("\n");
  document.getElementById("allowlist").value=(s.allowlist||[]).join("\n");
  document.getElementById("save").onclick=async()=>{
    const parse=id=>document.getElementById(id).value.split(/\s+/).map(x=>x.trim().replace(/^www\./,"")).filter(Boolean);
    await chrome.storage.local.set({blocklist:parse("blocklist"),allowlist:parse("allowlist")});
    document.getElementById("status").textContent="Saved.";
  };
})();
