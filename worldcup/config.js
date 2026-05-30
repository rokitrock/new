// =============================================================
//  CONFIG — edit this file with your own keys, then save.
// =============================================================

// 1) Firebase project config.
//    Get this from: Firebase console → Project settings → "Your apps"
//    → SDK setup and configuration → "Config".
//    Paste those values here.
export const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID",
};

// 2) Admins can edit the actual tournament results.
//    Add the email addresses (lowercase) that should be admins.
export const ADMIN_EMAILS = [
  "rishampreet10@gmail.com",
];

// 3) (Optional, advanced) Auto-fetch results from a football API.
//    Browsers block most football APIs (CORS) and would expose your
//    key, so this is OFF by default. If you later add a small proxy /
//    Cloud Function, set enabled:true and point `proxyUrl` at it.
//    The proxy is expected to return: { "Mexico": "winner", "Brazil": "sf", ... }
//    mapping team name -> stage key (see STAGES in scoring.js).
export const RESULTS_API = {
  enabled: false,
  proxyUrl: "", // e.g. "https://us-central1-yourproj.cloudfunctions.net/wcResults"
};
