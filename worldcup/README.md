# 🏆 World Cup 2026 — Predictions League

A small web app where players predict **how far each of the 48 teams will go**
at the 2026 FIFA World Cup (not scorelines). As teams are knocked out, everyone
earns points and the leaderboard updates live.

## How scoring works

Each team has a predicted **final stage**. You score points when you call it
right, and deeper runs are worth more:

| Stage | Points |
|-------|:--:|
| Group Stage (out) | 1 |
| Round of 32 | 2 |
| Round of 16 | 4 |
| Quarter-finals | 7 |
| Semi-finals | 11 |
| Final (runner-up) | 16 |
| Champion | 25 |

- **Exact** stage = full points.
- **Off by one** stage = half (rounded down).
- More than one off = 0.

Because teams get eliminated on different days, scores naturally accrue
**daily** through the tournament — every time the admin records a result,
everyone's totals recompute instantly.

## Tech

- Static front-end (HTML/CSS/vanilla JS modules) — host anywhere (GitHub Pages, Firebase Hosting…).
- **Firebase**: Firestore (shared predictions + results) and Auth (Google sign-in).
- No build step.

## Setup (one-time, ~10 min)

1. **Create a Firebase project** at <https://console.firebase.google.com>.
2. **Add a Web app** in the project; copy the `firebaseConfig` object.
3. Paste it into [`config.js`](./config.js). Add your admin email(s) to `ADMIN_EMAILS`.
4. **Enable Auth** → Sign-in method → **Google**.
5. **Create Firestore** (production mode). Open **Rules** and paste the contents
   of [`firestore.rules`](./firestore.rules) (set your admin email there too).
6. Serve the folder. Locally:
   ```bash
   cd worldcup
   python3 -m http.server 8080   # then open http://localhost:8080
   ```
   (Use a server, not `file://`, so ES modules + Firebase work.)

## Using it

- **Players**: sign in → *My Predictions* → pick a stage for every team → **Save**.
- **You (admin)**: as the tournament plays out, open the **Admin** tab, set how
  far each team actually got, and **Save results** (do this daily). Leave a team
  blank until its fate is known. Everyone's *Leaderboard* and *Results* update live.

## Auto-fetching results (optional, advanced)

Browsers can't safely call football APIs directly (CORS + your key would be
public). If you want auto-fetch, deploy a tiny proxy / Firebase Cloud Function
that returns `{ "Mexico": "winner", "Brazil": "sf", ... }` and set
`RESULTS_API` in `config.js`. The Admin **Try API fetch** button will then
pre-fill results for you to review and save.

## Notes

- Team list reflects the final draw (5 Dec 2025). If any name needs fixing,
  edit `GROUPS` in [`scoring.js`](./scoring.js).
- To change point values or the off-by-one rule, edit `STAGES` / `scoreTeam`
  in `scoring.js`.
