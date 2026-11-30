"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const Assessment = require("../assets/assessment-engine.js");

function readBalanced(source, start, opening, closing) {
  const first = source.indexOf(opening, start);
  assert.notEqual(first, -1, "expected literal or function body");
  let depth = 0, quote = "", escaped = false, lineComment = false, blockComment = false;
  for (let i = first; i < source.length; i++) {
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
    if (char === "'" || char === '"' || char === "\`") { quote = char; continue; }
    if (char === opening) depth++;
    else if (char === closing && --depth === 0) return source.slice(first, i + 1);
  }
  throw new Error("unclosed literal or function body");
}

function functionDeclaration(source, name) {
  const start = source.indexOf("function " + name + "(");
  assert.notEqual(start, -1, "missing function " + name);
  const bodyStart = source.indexOf("{", start);
  return source.slice(start, bodyStart) + readBalanced(source, bodyStart, "{", "}");
}

function questionBanks() {
  const source = fs.readFileSync(path.join(__dirname, "../assets/daily-learning.js"), "utf8");
  const declaration = source.indexOf("var facts =");
  assert.notEqual(declaration, -1, "daily learning facts were not found");
  const factsStart = source.indexOf("[", declaration);
  const factsLiteral = readBalanced(source, factsStart, "[", "]");
  const makeBank = new Function("Math", "facts",
    "var banks = {}; " +
    functionDeclaration(source, "shuffle") +
    functionDeclaration(source, "unique") +
    functionDeclaration(source, "bank") +
    "return bank;");
  const bank = makeBank(Math, new Function("return " + factsLiteral)());
  return Array.from({ length: 5 }, (_, day) => bank(day));
}

const banks = questionBanks();

for (let day = 0; day < 5; day++) {
  test("Day " + (day + 1) + " bank has 50 distinct usable questions", () => {
    const questions = banks[day];
    assert.equal(questions.length, 50);
    assert.equal(new Set(questions.map(question => question.id)).size, 50);
    for (const question of questions) {
      assert.ok(question.q);
      assert.ok(question.correct);
      assert.ok(question.options.includes(question.correct));
      assert.equal(question.options.length, 4);
      assert.equal(new Set(question.options).size, 4);
    }
  });

  for (const phase of ["pre", "post"]) {
    test("Day " + (day + 1) + " " + phase + " answers, navigation, resume and scoring", () => {
      const questions = banks[day];
      const ids = Array.from({ length: questions.length }, (_, index) => index);
      const attempt = Assessment.normalize({ ids, at: 0, answers: {}, started: "test" }, questions).attempt;
      assert.equal(Assessment.answeredCount(attempt, questions), 0);

      for (let position = 0; position < questions.length; position++) {
        assert.equal(Assessment.jump(attempt, position, questions.length), true);
        assert.equal(Assessment.questionAt(attempt, questions, attempt.at).id, questions[position].id);
        const question = questions[position];
        assert.equal(Assessment.answer(attempt, questions, question.options.indexOf(question.correct)), true);
        assert.equal(Assessment.answeredCount(attempt, questions), position + 1);
        if (position > 0) {
          assert.equal(Assessment.move(attempt, -1, questions.length), position - 1);
          assert.equal(Assessment.move(attempt, 1, questions.length), position);
        }
      }

      assert.equal(Assessment.move(attempt, 1, questions.length), questions.length - 1);
      assert.equal(Assessment.jump(attempt, 0, questions.length), true);
      assert.equal(Assessment.move(attempt, -1, questions.length), 0);

      const resumed = Assessment.normalize(JSON.parse(JSON.stringify(attempt)), questions).attempt;
      assert.equal(resumed.at, 0);
      assert.equal(Assessment.answeredCount(resumed, questions), 50);
      assert.deepEqual(Assessment.unanswered(resumed, questions), []);
      assert.equal(Assessment.score(resumed, questions), 50);
    });
  }
}

test("47 answered means exactly three unanswered; invalid and unrelated keys do not inflate it", () => {
  const questions = banks[0];
  const attempt = Assessment.normalize({
    ids: Array.from({ length: 50 }, (_, index) => index),
    at: 0,
    answers: { "unrelated-key": questions[0].correct }
  }, questions).attempt;
  const missing = new Set([4, 23, 49]);
  for (let position = 0; position < 50; position++) {
    if (missing.has(position)) continue;
    attempt.at = position;
    const question = questions[position];
    assert.equal(Assessment.answer(attempt, questions, question.options.indexOf(question.correct)), true);
  }
  assert.equal(Assessment.answeredCount(attempt, questions), 47);
  assert.deepEqual(Assessment.unanswered(attempt, questions), [4, 23, 49]);
  assert.equal(Assessment.score(attempt, questions), null);
  for (const position of missing) {
    attempt.at = position;
    assert.equal(Assessment.answer(attempt, questions, questions[position].options.indexOf(questions[position].correct)), true);
  }
  assert.equal(Assessment.answeredCount(attempt, questions), 50);
  assert.equal(Assessment.score(attempt, questions), 50);
});

test("all questions can be attempted with a 47/50 score without undercounting answers", () => {
  const questions = banks[4];
  const attempt = Assessment.normalize({ ids: Array.from({ length: 50 }, (_, i) => i), at: 0, answers: {} }, questions).attempt;
  for (let position = 0; position < 50; position++) {
    attempt.at = position;
    const question = questions[position];
    const correct = question.options.indexOf(question.correct);
    const selected = position < 47 ? correct : (correct === 0 ? 1 : 0);
    assert.equal(Assessment.answer(attempt, questions, selected), true);
  }
  assert.equal(Assessment.answeredCount(attempt, questions), 50);
  assert.equal(Assessment.unanswered(attempt, questions).length, 0);
  assert.equal(Assessment.score(attempt, questions), 47);
});

test("resuming a malformed partial attempt repairs navigation while preserving valid answers", () => {
  const questions = banks[2];
  const valid = { ids: [questions[7].id, 7, 7, -1], at: 900, answers: { [questions[7].id]: questions[7].correct }, started: "saved" };
  const normalized = Assessment.normalize(valid, questions);
  assert.equal(normalized.changed, true);
  assert.equal(normalized.attempt.ids.length, 50);
  assert.equal(new Set(normalized.attempt.ids).size, 50);
  assert.equal(normalized.attempt.at, 49);
  assert.equal(normalized.attempt.started, "saved");
  assert.equal(Assessment.answeredCount(normalized.attempt, questions), 1);
  assert.equal(normalized.attempt.answers[questions[7].id], questions[7].correct);
});

test("invalid choices and out-of-range question jumps are ignored", () => {
  const questions = banks[1];
  const attempt = Assessment.normalize({ ids: Array.from({ length: 50 }, (_, i) => i), at: 0, answers: {} }, questions).attempt;
  assert.equal(Assessment.answer(attempt, questions, -1), false);
  assert.equal(Assessment.answer(attempt, questions, 9), false);
  assert.equal(Assessment.jump(attempt, -1, 50), false);
  assert.equal(Assessment.jump(attempt, 50, 50), false);
  assert.equal(Assessment.answeredCount(attempt, questions), 0);
});

test("production UI saves answers in place and exposes direct jump and missing-answer paths", () => {
  const source = fs.readFileSync(path.join(__dirname, "../assets/daily-learning.js"), "utf8");
  const saveStart = source.indexOf("window.saveAssessmentAnswer=function");
  const moveStart = source.indexOf("window.moveAssessment=function", saveStart);
  assert.ok(saveStart >= 0 && moveStart > saveStart);
  assert.equal(source.slice(saveStart, moveStart).includes("paintAssessment("), false);
  assert.match(source, /window\.jumpAssessment=function/);
  assert.match(source, /assessmentEngine\.unanswered/);
  assert.match(source, /assessmentEngine\.score/);
  assert.match(source, /Question navigator/);
  assert.match(source, /assessmentEngine\.move\(a,Number\(delta\),bank\(day\)\.length\)===false/,
    "moving back to question one must not be mistaken for a failed move");
});