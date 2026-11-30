"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../assets/firebase-portal.js"), "utf8");
const bridge = fs.readFileSync(path.join(__dirname, "../assets/firebase-bridge.js"), "utf8");

function extractFunction(name) {
  const start = source.indexOf("function " + name + "(");
  assert.notEqual(start, -1, "missing " + name);
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  let quote = "";
  let escaped = false;
  for (let i = bodyStart; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "'" || char === '"' || char === "`") {
      quote = char;
      continue;
    }
    if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("unclosed function " + name);
}

function loadFunction(name, parameters, values) {
  const declaration = extractFunction(name);
  const fn = new Function(...parameters, declaration + "\nreturn " + name + ";");
  return fn(...values);
}

test("successful login status clears a stale authentication error", () => {
  const elements = {
    firebaseLoginStatus: { textContent: "" },
    loginError: { textContent: "", style: { display: "none" } }
  };
  const loginMessage = loadFunction("loginMessage", ["document"], [{ getElementById: id => elements[id] }]);
  loginMessage("Sign-in failed", true);
  assert.equal(elements.loginError.style.display, "block");
  loginMessage("Opening Google sign-in…");
  assert.equal(elements.loginError.textContent, "");
  assert.equal(elements.loginError.style.display, "none");
  assert.equal(elements.firebaseLoginStatus.textContent, "Opening Google sign-in…");
});

test("popup-blocked errors tell learners how to recover", () => {
  const readableError = loadFunction("readableError", ["globalThis"], [{ location: { hostname: "sarlayash.github.io" } }]);
  assert.match(readableError({ code: "auth/popup-blocked" }), /allow pop-ups for sarlayash\.github\.io/i);
});

test("unauthorized-domain errors identify the site and Firebase setting", () => {
  const readableError = loadFunction("readableError", ["globalThis"], [{ location: { hostname: "sarlayash.github.io" } }]);
  const message = readableError({ code: "auth/unauthorized-domain" });
  assert.match(message, /sarlayash\.github\.io/);
  assert.match(message, /Authorized domains/);
});

test("popup close and blocked storage errors have specific guidance", () => {
  const readableError = loadFunction("readableError", ["globalThis"], [{ location: { hostname: "sarlayash.github.io" } }]);
  assert.match(readableError({ code: "auth/popup-closed-by-user" }), /closed before sign-in finished/i);
  assert.match(readableError({ code: "auth/web-storage-unsupported" }), /Enable cookies and site storage/i);
});

test("GitHub Pages Google login avoids the cross-site redirect fallback", () => {
  const start = source.indexOf("  window.firebaseSignInGoogle = async () => {");
  assert.notEqual(start, -1);
  const end = source.indexOf("\n  };", start);
  assert.ok(end > start);
  const handler = source.slice(start, end);
  assert.match(handler, /signInWithPopup/);
  assert.match(handler, /googleSignInInFlight/);
  assert.doesNotMatch(handler, /signInWithRedirect/);
});

test("course admin resolution accepts verified owner email and Firebase admin claim only", () => {
  const isCourseAdmin = loadFunction("isCourseAdmin", [], []);
  assert.equal(isCourseAdmin({ admin: true }, { email: "learner@example.com" }), true);
  assert.equal(isCourseAdmin({ email_verified: true, email: "KAPILNARULA27JULY@GMAIL.COM" }, {}), true);
  assert.equal(isCourseAdmin({}, { email: "kapilnarula27july@gmail.com", emailVerified: true }), true);
  assert.equal(isCourseAdmin({ email_verified: false }, { email: "kapilnarula27july@gmail.com", emailVerified: false }), false);
  assert.equal(isCourseAdmin({ email_verified: true, email: "other@example.com" }, {}), false);
});
test("cold sign-in startup shows progress and preloads auth dependencies", () => {
  const index = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.match(source, /Connecting securely to Google sign-in/);
  assert.match(source, /Google sign-in is ready/);
  assert.match(index, /rel="preconnect" href="https:\/\/identitytoolkit\.googleapis\.com"/);
  assert.match(index, /rel="modulepreload" href="https:\/\/www\.gstatic\.com\/firebasejs\/13\.4\.0\/firebase-auth\.js"/);
  assert.match(index, /firebase-portal\.js\?v=account-link-notifications-20261130/);
});

test("admin identity and local profile appear before token refresh", () => {
  const start = source.indexOf("authSdk.onAuthStateChanged(auth, async user => {");
  assert.notEqual(start, -1);
  const fastRole = source.indexOf("let isAdmin = isCourseAdmin({}, user);", start);
  const localActivation = source.indexOf("window.activateFirebaseLearner?.(user, isAdmin);", start);
  const tokenRefresh = source.indexOf("await authSdk.getIdTokenResult(user);", start);
  assert.ok(fastRole > start && fastRole < tokenRefresh);
  assert.ok(localActivation > fastRole && localActivation < tokenRefresh);
  assert.ok(source.indexOf("auth?.currentUser?.uid !== user.uid || currentUser?.uid !== user.uid", tokenRefresh) > tokenRefresh);
});

test("Google sign-in does not wait for Firestore initialization", () => {
  const start = source.indexOf("window.firebaseSignInGoogle = async () => {");
  assert.notEqual(start, -1);
  const end = source.indexOf("\n  };", start);
  const handler = source.slice(start, end);
  assert.match(handler, /if \(!auth\)/);
  assert.doesNotMatch(handler, /cloudReady/);
  assert.match(source, /const firestoreReady = import\([\s\S]*?firebase-firestore\.js[\s\S]*?\)\.then/);
  const authCallback = source.indexOf("authSdk.onAuthStateChanged(auth, async user => {");
  const localActivation = source.indexOf("window.activateFirebaseLearner?.(user, isAdmin);", authCallback);
  const waitForCloud = source.indexOf("const cloudAvailable = await firestoreReady;", authCallback);
  assert.ok(localActivation > authCallback && localActivation < waitForCloud);
});

test("a stalled Firebase auth startup gives learners actionable feedback", () => {
  assert.match(source, /Google sign-in is taking longer than expected/);
  assert.match(source, /clearTimeout\(authStartupTimer\)/);
});

test("authentication initializes before the Firestore SDK", () => {
  const start = source.indexOf("const [{ initializeApp }, authSdk] = await Promise.all([");
  assert.notEqual(start, -1);
  const end = source.indexOf("const app = initializeApp(FIREBASE_CONFIG);", start);
  const authStartup = source.slice(start, end);
  assert.match(authStartup, /firebase-auth\.js/);
  assert.doesNotMatch(authStartup, /firebase-firestore\.js/);
  assert.match(source, /const firestoreReady = import\(/);
});

test("admin dashboard shows a connecting state while course data loads", () => {
  assert.match(source, /Connecting to learner data/);
  assert.match(source, /The live admin dashboard will appear/);
});


test("saved guest profiles can link Google and merge progress into an existing account", () => {
  assert.match(source, /firebaseConnectGoogle/);
  assert.match(source, /window\.firebaseOpenGoogleSignIn/);
  assert.match(source, /saved progress here will be preserved and merged/);
  assert.match(source, /window\.firebaseMergeLearnerProgress = mergeLearnerProgress/);
  assert.match(bridge, /guestState = !owner && activeRaw/);
  const start = bridge.indexOf("window.activateFirebaseLearner = function");
  const merge = bridge.indexOf("window.firebaseMergeLearnerProgress(guestState, readState(ownRaw))", start);
  const save = bridge.indexOf("localStorage.setItem(ownKey", start);
  assert.ok(merge > start && merge < save, "guest and account progress must merge before the profile is saved");
});

test("daily and score notifications persist in cloud-synced learner progress", () => {
  assert.match(source, /function generatedNoticeId/);
  assert.match(source, /state\.notificationHistory = generatedNotifications\.slice\(\)/);
  assert.match(source, /queueProgress\(state\)/);
  assert.match(source, /Sign in with Google to sync notifications across devices/);
  assert.match(source, /function loadGeneratedNotifications\(user\)[\s\S]*?state\.notificationHistory/);
});

test("badge and certificate reminders use their own module indexes", () => {
  assert.match(source, /day: badgeModule, referenceTitle: DAILY_REFERENCE_LINKS\[badgeModule\]/);
  assert.match(source, /day: certificateModule, referenceTitle: DAILY_REFERENCE_LINKS\[certificateModule\]/);
  assert.doesNotMatch(source, /day: badgeDay|day: certificateDay/);
});
