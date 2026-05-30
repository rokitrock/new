// =============================================================
//  Tournament data + scoring engine
//  (pure functions — no Firebase here, easy to reason about/test)
// =============================================================

// The stages a team can reach, in order. `points` is the reward for
// correctly predicting that a team's run ENDS at this stage.
// Deeper runs are worth more (predicting the champion is the hardest call).
export const STAGES = [
  { key: "group",  label: "Group Stage (out)", short: "Group",  points: 1 },
  { key: "r32",    label: "Round of 32",       short: "R32",    points: 2 },
  { key: "r16",    label: "Round of 16",       short: "R16",    points: 4 },
  { key: "qf",     label: "Quarter-finals",    short: "QF",     points: 7 },
  { key: "sf",     label: "Semi-finals",       short: "SF",     points: 11 },
  { key: "final",  label: "Final (Runner-up)", short: "Final",  points: 16 },
  { key: "winner", label: "Champion",          short: "Winner", points: 25 },
];

export const STAGE_INDEX = Object.fromEntries(STAGES.map((s, i) => [s.key, i]));
export const stageLabel = (key) =>
  (STAGES.find((s) => s.key === key) || {}).label || "—";

// 2026 FIFA World Cup — final group draw (48 teams).
// Each team has a flag emoji for display. Admins can correct names below
// if a playoff slot ends up labelled differently.
export const GROUPS = {
  A: [["Mexico","🇲🇽"],["South Africa","🇿🇦"],["South Korea","🇰🇷"],["Czechia","🇨🇿"]],
  B: [["Canada","🇨🇦"],["Switzerland","🇨🇭"],["Qatar","🇶🇦"],["Bosnia & Herzegovina","🇧🇦"]],
  C: [["Brazil","🇧🇷"],["Morocco","🇲🇦"],["Scotland","🏴"],["Haiti","🇭🇹"]],
  D: [["United States","🇺🇸"],["Paraguay","🇵🇾"],["Australia","🇦🇺"],["Türkiye","🇹🇷"]],
  E: [["Germany","🇩🇪"],["Curaçao","🇨🇼"],["Ivory Coast","🇨🇮"],["Ecuador","🇪🇨"]],
  F: [["Netherlands","🇳🇱"],["Japan","🇯🇵"],["Tunisia","🇹🇳"],["Sweden","🇸🇪"]],
  G: [["Belgium","🇧🇪"],["Egypt","🇪🇬"],["Iran","🇮🇷"],["New Zealand","🇳🇿"]],
  H: [["Spain","🇪🇸"],["Cape Verde","🇨🇻"],["Saudi Arabia","🇸🇦"],["Uruguay","🇺🇾"]],
  I: [["France","🇫🇷"],["Senegal","🇸🇳"],["Norway","🇳🇴"],["Iraq","🇮🇶"]],
  J: [["Argentina","🇦🇷"],["Algeria","🇩🇿"],["Austria","🇦🇹"],["Jordan","🇯🇴"]],
  K: [["Portugal","🇵🇹"],["Colombia","🇨🇴"],["Uzbekistan","🇺🇿"],["DR Congo","🇨🇩"]],
  L: [["England","🏴"],["Croatia","🇭🇷"],["Ghana","🇬🇭"],["Panama","🇵🇦"]],
};

// Flat list of all team names, and a name->flag lookup.
export const TEAMS = [];
export const FLAGS = {};
for (const g of Object.keys(GROUPS)) {
  for (const [name, flag] of GROUPS[g]) {
    TEAMS.push(name);
    FLAGS[name] = flag;
  }
}

// ---- Scoring ----------------------------------------------------
// Compare a user's predicted final stage for a team against the actual
// final stage. Exact match = full points for that stage. Off by one
// stage = half (rounded down). Further off = 0.
export function scoreTeam(predictedKey, actualKey) {
  if (!predictedKey || !actualKey) return { points: 0, exact: false, near: false };
  const pi = STAGE_INDEX[predictedKey];
  const ai = STAGE_INDEX[actualKey];
  if (pi == null || ai == null) return { points: 0, exact: false, near: false };
  const diff = Math.abs(pi - ai);
  if (diff === 0) return { points: STAGES[ai].points, exact: true, near: false };
  if (diff === 1) return { points: Math.floor(STAGES[ai].points / 2), exact: false, near: true };
  return { points: 0, exact: false, near: false };
}

// Score a whole prediction set against results.
// picks:   { teamName: stageKey }
// results: { teamName: stageKey }   (only teams whose fate is known)
// Returns { total, decided, breakdown:[{team, predicted, actual, points, exact, near, pending}] }
export function scorePredictions(picks, results) {
  picks = picks || {};
  results = results || {};
  let total = 0;
  let decided = 0;
  const breakdown = [];
  for (const team of TEAMS) {
    const predicted = picks[team] || null;
    const actual = results[team] || null;
    if (actual) {
      const s = scoreTeam(predicted, actual);
      total += s.points;
      decided += 1;
      breakdown.push({ team, predicted, actual, ...s, pending: false });
    } else {
      breakdown.push({ team, predicted, actual: null, points: 0, exact: false, near: false, pending: true });
    }
  }
  return { total, decided, breakdown };
}
