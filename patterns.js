// EDITABLE PATTERN LIST — edit this file to add/remove detection phrases.
// weight: 3 = high-confidence alone, 2 = strong, 1 = weak (needs stacking)
// threshold is in defaults.js (default 3)
const AI_BLOCKER_PATTERNS = [
  { text: "as an ai language model", weight: 3 },
  { text: "as an ai", weight: 2 },
  { text: "as of my last knowledge update", weight: 3 },
  { text: "as of my knowledge cutoff", weight: 3 },
  { text: "i cannot browse the internet", weight: 3 },
  { text: "it's important to note that", weight: 1 },
  { text: "it is important to note that", weight: 1 },
  { text: "in today's fast-paced world", weight: 2 },
  { text: "in today's digital age", weight: 1 },
  { text: "delve into", weight: 1 },
  { text: "delve", weight: 1 },
  { text: "furthermore,", weight: 1 },
  { text: "moreover,", weight: 1 },
  { text: "in conclusion,", weight: 1 },
  { text: "when it comes to", weight: 1 },
  { text: "unlock the power of", weight: 1 },
  { text: "elevate your", weight: 1 },
  { text: "game-changer", weight: 1 },
  { text: "tapestry", weight: 1 },
  { text: "landscape of", weight: 1 }
];
// Stacked-pattern rule: 3+ occurrences of "furthermore" counts extra
const AI_BLOCKER_STACKED = [{ text: "furthermore", minCount: 3, weight: 2 }];
if (typeof globalThis !== "undefined") { globalThis.AI_BLOCKER_PATTERNS = AI_BLOCKER_PATTERNS; globalThis.AI_BLOCKER_STACKED = AI_BLOCKER_STACKED; }
