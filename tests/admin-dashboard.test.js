"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const source = fs.readFileSync(path.join(__dirname, "../assets/firebase-portal.js"), "utf8");

function extractFunction(name) {
  const start = source.indexOf("function " + name + "(");
  assert.notEqual(start, -1, "missing " + name);
  const bodyStart = source.indexOf("{", start);
  let depth = 0, quote = "", escaped = false, lineComment = false, blockComment = false;
  for (let i = bodyStart; i < source.length; i++) {
    const char = source[i], next = source[i + 1];
    if (lineComment) { if (char === "\n") lineComment = false; continue; }
    if (blockComment) { if (char === "*" && next === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "/" && next === "/") { lineComment = true; i++; continue; }
    if (char === "/" && next === "*") { blockComment = true; i++; continue; }
    if (char === "\"" || char === "'" || char === "`") { quote = char; continue; }
    if (char === "{") depth++;
    else if (char === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("unclosed function " + name);
}

function loadFunction(name, parameters, values) {
  const declaration = extractFunction(name);
  const factory = new Function(...parameters, declaration + "\nreturn " + name + ";");
  return factory(...values);
}

test("daily sync writes the rule-compatible 8 sections per module", () => {
  const feedback = { "day-1": { contentRating: 5, deliveryRating: 4 } };
  const merge = (current, previous) => ({ values: [...(previous.values || []), ...(current.values || [])] });
  const makeDaySummary = loadFunction("makeDaySummary", ["myFeedback", "mergeLearnerProgress"], [feedback, merge]);
  const summary = makeDaySummary({
    dailySections: { 0: { topics: true, simulator: true, notes: true, placement: true, assignment: true } },
    assessments: { 0: { pre: { passed: true }, post: { passed: true } } },
    wheel: { 0: { seen: Array(25).fill(1) } },
    _legacyDayRecords: { 1: { completedSections: 9 } }
  }, 0);
  assert.equal(summary.sectionsTotal, 8);
  assert.equal(summary.completedSections, 8);
  assert.equal(summary.wheelQuestions, 25);
});

test("learner summary totals match the Firestore 40-section schema", () => {
  const makeSummary = extractFunction("makeSummary");
  assert.match(makeSummary, /sectionsCompleted:\s*Math\.min\(40,/);
  assert.match(makeSummary, /sectionsTotal:\s*40/);
  assert.doesNotMatch(makeSummary, /wheel\?\.\[day\]\?\.seen[^\n]*sectionsCompleted/);
});

test("analytics score attempts honor the selected module", () => {
  const dateValue = value => value ? new Date(value) : null;
  const collect = loadFunction("collectAdminScoreAttempts", ["dateValue"], [dateValue]);
  const records = [
    { uid: "one", day: 1, preScores: [{ score: 49, passed: true, at: "2026-11-28T10:00:00Z" }] },
    { uid: "two", day: 2, preScores: [{ score: 42, passed: false, at: "2026-11-29T10:00:00Z" }] }
  ];
  const selected = collect(records, 2, null);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].day, 2);
  const svg = loadFunction("renderAdminScoreSvg", [], [])(selected, 2);
  assert.match(svg, /Module 2/);
  assert.doesNotMatch(svg, /Module 1/);
});

test("dashboard filter state is passed explicitly and final scores are synchronous", () => {
  const render = extractFunction("renderAdminDashboard");
  assert.match(render, /buildAdminAnalytics\(adminAnalyticsModule,\s*adminAnalyticsRange\)/);
  assert.match(render, /dayFilter\.value\s*=\s*adminAnalyticsModule/);
  const finalScore = loadFunction("finalAssessmentScore", [], []);
  const display = loadFunction("displayFinalAssessmentScore", ["finalAssessmentScore"], [finalScore]);
  assert.equal(display({ preScores: [{ score: 47, at: "2026-11-29T10:00:00Z" }] }, "pre", 50), "47/50");
});
