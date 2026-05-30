// =============================================================
//  World Cup 2026 Predictions League — Firebase app logic
// =============================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, getDocs, onSnapshot, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { firebaseConfig, ADMIN_EMAILS, RESULTS_API } from "./config.js";
import {
  STAGES, GROUPS, TEAMS, FLAGS, stageLabel, scorePredictions,
} from "./scoring.js";

// ---- guard: config not filled in yet ----
const $ = (sel) => document.querySelector(sel);
function fatal(msg) {
  $("#gate").classList.remove("hidden");
  $("#app").classList.add("hidden");
  $("#signinBtn").disabled = true;
  $("#gateNote").innerHTML = msg;
}
if (!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("YOUR_")) {
  fatal("⚠️ Firebase isn’t configured yet. Open <code>worldcup/config.js</code> and paste your Firebase project config, then reload.");
}

// ---- init firebase ----
let app, auth, db;
try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
} catch (e) {
  fatal("Firebase failed to initialize: " + e.message);
}

let currentUser = null;
let isAdmin = false;
let myPicks = {};      // { team: stageKey }
let results = {};      // { team: stageKey }
let allPredictions = []; // [{uid, name, picks}]

const provider = new GoogleAuthProvider();

// ---------- Auth ----------
$("#signinBtn")?.addEventListener("click", async () => {
  try { await signInWithPopup(auth, provider); }
  catch (e) { $("#gateNote").textContent = "Sign-in failed: " + e.message; }
});

if (auth) onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    $("#gate").classList.remove("hidden");
    $("#app").classList.add("hidden");
    $("#userbox").innerHTML = "";
    return;
  }
  isAdmin = ADMIN_EMAILS.map((e) => e.toLowerCase()).includes((user.email || "").toLowerCase());
  $("#gate").classList.add("hidden");
  $("#app").classList.remove("hidden");
  renderUserbox();
  if (isAdmin) $("#adminTab").classList.remove("hidden");

  await loadMyPicks();
  buildPredictionGrid();
  if (isAdmin) buildAdminGrid();
  subscribeResults();
  subscribeLeaderboard();
});

function renderUserbox() {
  const u = currentUser;
  const photo = u.photoURL || "";
  $("#userbox").innerHTML = `
    ${photo ? `<img class="avatar" src="${photo}" alt="">` : `<div class="avatar"></div>`}
    <div class="who"><b>${escapeHtml(u.displayName || "Player")}</b>
      <span>${escapeHtml(u.email || "")}${isAdmin ? " · admin" : ""}</span></div>
    <button class="btn ghost" id="signoutBtn">Sign out</button>`;
  $("#signoutBtn").addEventListener("click", () => signOut(auth));
}

// ---------- Tabs ----------
document.querySelectorAll(".tab").forEach((t) => {
  t.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    $("#view-" + t.dataset.tab).classList.add("active");
    if (t.dataset.tab === "results") renderBreakdown();
  });
});

// ---------- Predictions grid ----------
function stageOptions(selected) {
  let html = `<option value="">— pick —</option>`;
  for (const s of STAGES) {
    html += `<option value="${s.key}" ${selected === s.key ? "selected" : ""}>${s.short} · ${s.points}pt</option>`;
  }
  return html;
}

function buildPredictionGrid() {
  const root = $("#groups");
  root.innerHTML = "";
  for (const g of Object.keys(GROUPS)) {
    const div = document.createElement("div");
    div.className = "group";
    div.innerHTML = `<h3>Group ${g}</h3>` + GROUPS[g].map(([name]) => `
      <div class="team-row">
        <span class="flag">${FLAGS[name]}</span>
        <span class="name">${escapeHtml(name)}</span>
        <select data-team="${escapeHtml(name)}">${stageOptions(myPicks[name])}</select>
      </div>`).join("");
    root.appendChild(div);
  }
  root.querySelectorAll("select").forEach((sel) => {
    if (sel.value) sel.classList.add("set");
    sel.addEventListener("change", () => {
      const team = sel.dataset.team;
      if (sel.value) { myPicks[team] = sel.value; sel.classList.add("set"); }
      else { delete myPicks[team]; sel.classList.remove("set"); }
      updatePredictStatus();
    });
  });
  updatePredictStatus();
}

function updatePredictStatus() {
  const n = Object.keys(myPicks).length;
  $("#predictStatus").textContent = `${n} of ${TEAMS.length} teams picked`;
}

$("#clearBtn")?.addEventListener("click", () => {
  myPicks = {};
  buildPredictionGrid();
});

$("#saveBtn")?.addEventListener("click", async () => {
  try {
    await setDoc(doc(db, "predictions", currentUser.uid), {
      uid: currentUser.uid,
      name: currentUser.displayName || currentUser.email || "Player",
      photo: currentUser.photoURL || "",
      picks: myPicks,
      updatedAt: serverTimestamp(),
    });
    flash("#predictBanner", "✅ Predictions saved!", "ok");
  } catch (e) {
    flash("#predictBanner", "Could not save: " + e.message, "err");
  }
});

async function loadMyPicks() {
  try {
    const snap = await getDoc(doc(db, "predictions", currentUser.uid));
    myPicks = snap.exists() ? (snap.data().picks || {}) : {};
  } catch { myPicks = {}; }
}

// ---------- Results (live) ----------
function subscribeResults() {
  onSnapshot(doc(db, "results", "tournament"), (snap) => {
    results = snap.exists() ? (snap.data().teams || {}) : {};
    if (isAdmin) syncAdminGrid();
    renderBreakdown();
    renderLeaderboard();
  });
}

// ---------- Leaderboard (live) ----------
function subscribeLeaderboard() {
  onSnapshot(collection(db, "predictions"), (snap) => {
    allPredictions = snap.docs.map((d) => d.data());
    renderLeaderboard();
  });
}

function renderLeaderboard() {
  const rows = allPredictions.map((p) => {
    const { total, decided } = scorePredictions(p.picks, results);
    return { name: p.name || "Player", uid: p.uid, total, decided };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  const body = $("#lbBody");
  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="4" class="note">No predictions yet. Be the first!</td></tr>`;
  } else {
    body.innerHTML = rows.map((r, i) => `
      <tr class="${r.uid === currentUser?.uid ? "me-row" : ""}">
        <td class="rank ${i < 3 ? "r" + (i + 1) : ""}">${i + 1}</td>
        <td>${escapeHtml(r.name)}${r.uid === currentUser?.uid ? " (you)" : ""}</td>
        <td>${r.decided}/${TEAMS.length}</td>
        <td class="pts">${r.total}</td>
      </tr>`).join("");
  }

  const decidedCount = Object.keys(results).length;
  const myRank = rows.findIndex((r) => r.uid === currentUser?.uid);
  const mine = rows[myRank];
  $("#kpis").innerHTML = `
    <div class="kpi"><b>${rows.length}</b><span>Players</span></div>
    <div class="kpi"><b>${decidedCount}/${TEAMS.length}</b><span>Teams decided</span></div>
    <div class="kpi"><b>${mine ? mine.total : 0}</b><span>Your points</span></div>
    <div class="kpi"><b>${myRank >= 0 ? "#" + (myRank + 1) : "—"}</b><span>Your rank</span></div>`;
  $("#lbNote").textContent = decidedCount === 0
    ? "Scores stay at zero until the first results are recorded."
    : "Live standings — points update as teams are knocked out.";
}

// ---------- My breakdown ----------
function renderBreakdown() {
  const { breakdown } = scorePredictions(myPicks, results);
  $("#breakdownBody").innerHTML = breakdown.map((b) => {
    let tag;
    if (b.pending) tag = `<span class="pill pending">pending</span>`;
    else if (b.exact) tag = `<span class="pill exact">+${b.points} exact</span>`;
    else if (b.near) tag = `<span class="pill near">+${b.points} close</span>`;
    else tag = `<span class="pill miss">0</span>`;
    return `<tr>
      <td>${FLAGS[b.team]} ${escapeHtml(b.team)}</td>
      <td>${b.predicted ? stageLabel(b.predicted) : '<span class="note">no pick</span>'}</td>
      <td>${b.actual ? stageLabel(b.actual) : '<span class="note">—</span>'}</td>
      <td class="pts">${tag}</td>
    </tr>`;
  }).join("");
}

// ---------- Admin grid ----------
function buildAdminGrid() {
  const root = $("#adminGroups");
  root.innerHTML = "";
  for (const g of Object.keys(GROUPS)) {
    const div = document.createElement("div");
    div.className = "group";
    div.innerHTML = `<h3>Group ${g}</h3>` + GROUPS[g].map(([name]) => `
      <div class="team-row">
        <span class="flag">${FLAGS[name]}</span>
        <span class="name">${escapeHtml(name)}</span>
        <select data-team="${escapeHtml(name)}" data-admin="1">${stageOptions(results[name])}</select>
      </div>`).join("");
    root.appendChild(div);
  }
  root.querySelectorAll("select[data-admin]").forEach((sel) => {
    if (sel.value) sel.classList.add("set");
    sel.addEventListener("change", () => {
      const team = sel.dataset.team;
      if (sel.value) { results[team] = sel.value; sel.classList.add("set"); }
      else { delete results[team]; sel.classList.remove("set"); }
    });
  });
}

function syncAdminGrid() {
  document.querySelectorAll("#adminGroups select[data-admin]").forEach((sel) => {
    const v = results[sel.dataset.team] || "";
    sel.value = v;
    sel.classList.toggle("set", !!v);
  });
}

$("#saveResultsBtn")?.addEventListener("click", async () => {
  try {
    await setDoc(doc(db, "results", "tournament"), {
      teams: results,
      updatedAt: serverTimestamp(),
      updatedBy: currentUser.email || currentUser.uid,
    });
    flash("#predictBanner", "", "ok"); // no-op for predict view
    alert("Results saved. Scores updated for everyone.");
  } catch (e) {
    alert("Could not save results: " + e.message);
  }
});

// Optional API fetch (disabled unless a proxy is configured in config.js)
$("#apiFetchBtn")?.addEventListener("click", async () => {
  if (!RESULTS_API.enabled || !RESULTS_API.proxyUrl) {
    alert("Auto-fetch is off. To enable it, set RESULTS_API in config.js to point at a proxy/Cloud Function that returns { team: stageKey }.");
    return;
  }
  try {
    const res = await fetch(RESULTS_API.proxyUrl);
    const data = await res.json();
    // Merge only known teams.
    for (const t of TEAMS) if (data[t]) results[t] = data[t];
    syncAdminGrid();
    alert("Fetched results. Review, then click ‘Save results’.");
  } catch (e) {
    alert("API fetch failed: " + e.message);
  }
});

// ---------- helpers ----------
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
let flashTimer;
function flash(sel, msg, kind) {
  const el = $(sel);
  if (!el || !msg) return;
  const prev = el.innerHTML;
  el.classList.add(kind === "err" ? "err" : "ok");
  const saved = el.getAttribute("data-orig") || prev;
  if (!el.getAttribute("data-orig")) el.setAttribute("data-orig", prev);
  el.innerHTML = msg;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    el.innerHTML = el.getAttribute("data-orig");
    el.classList.remove("ok", "err");
  }, 2600);
}
