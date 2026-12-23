// EDITABLE DEFAULTS — starter blocklist. User edits live in chrome.storage (Options page / popup),
// this list is only the first-run seed.
const AI_BLOCKER_DEFAULT_BLOCKLIST = [
  // Curated starter examples of AI content-farm / slop-style domains.
  // This is a starter list, not a claim about every page on a domain — edit freely in Options.
  "aicontentfarm.example",
  "bestaianswers.com",
  "aitrendz.com",
  "contentgptfarm.com",
  "slopnewsdaily.com",
  "autoblogai.com",
  "seofarmai.com",
  "quickanswerai.com"
];
const AI_BLOCKER_DEFAULTS = {
  enabled: true,
  blockDomains: true,
  detectContent: true,
  filterSearch: true,
  killOverviews: true,
  threshold: 3,
  blocklist: AI_BLOCKER_DEFAULT_BLOCKLIST,
  allowlist: [],
  totalBlocked: 0
};
if (typeof globalThis !== "undefined") { globalThis.AI_BLOCKER_DEFAULTS = AI_BLOCKER_DEFAULTS; globalThis.AI_BLOCKER_DEFAULT_BLOCKLIST = AI_BLOCKER_DEFAULT_BLOCKLIST; }
