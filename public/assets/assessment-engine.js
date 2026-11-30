(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.DigitalAssessment = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";
  function isRecord(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function questionIndex(value, questions) {
    if (Number.isInteger(value) && value >= 0 && value < questions.length) return value;
    if (typeof value === "string") return questions.findIndex(function (question) { return question && question.id === value; });
    return -1;
  }
  function normalize(attempt, questions) {
    questions = Array.isArray(questions) ? questions : [];
    var source = isRecord(attempt) ? attempt : {}, ids = [], seen = Object.create(null);
    (Array.isArray(source.ids) ? source.ids : []).forEach(function (value) {
      var index = questionIndex(value, questions);
      if (index >= 0 && !seen[index]) { seen[index] = true; ids.push(index); }
    });
    for (var i = 0; i < questions.length; i++) if (!seen[i]) ids.push(i);
    var rawAt = Number(source.at);
    var at = Number.isFinite(rawAt) ? Math.max(0, Math.min(questions.length - 1, Math.trunc(rawAt))) : 0;
    if (!questions.length) at = 0;
    var answers = isRecord(source.answers) ? source.answers : {};
    var normalized = Object.assign({}, source, { ids: ids, at: at, answers: answers });
    var changed = JSON.stringify(source.ids || []) !== JSON.stringify(ids) || source.at !== at || source.answers !== answers;
    return { attempt: normalized, changed: changed };
  }
  function questionAt(attempt, questions, position) {
    var index = attempt && Array.isArray(attempt.ids) ? attempt.ids[position] : -1;
    return Number.isInteger(index) && index >= 0 && index < questions.length ? questions[index] : null;
  }
  function isAnswered(attempt, questions, position) {
    var question = questionAt(attempt, questions, position);
    if (!question || !isRecord(attempt.answers)) return false;
    var answer = attempt.answers[question.id];
    return typeof answer === "string" && Array.isArray(question.options) && question.options.indexOf(answer) >= 0;
  }
  function answeredCount(attempt, questions) {
    var count = 0;
    for (var i = 0; i < attempt.ids.length; i++) if (isAnswered(attempt, questions, i)) count++;
    return count;
  }
  function unanswered(attempt, questions) {
    var result = [];
    for (var i = 0; i < attempt.ids.length; i++) if (!isAnswered(attempt, questions, i)) result.push(i);
    return result;
  }
  function answer(attempt, questions, optionIndex) {
    if (!attempt || !Array.isArray(attempt.ids) || !Number.isInteger(attempt.at)) return false;
    var question = questionAt(attempt, questions, attempt.at);
    if (!question || !Array.isArray(question.options) || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= question.options.length) return false;
    if (!isRecord(attempt.answers)) attempt.answers = {};
    attempt.answers[question.id] = question.options[optionIndex];
    return true;
  }
  function move(attempt, delta, questionCount) {
    if (!attempt || !Number.isInteger(attempt.at) || !Number.isInteger(delta) || questionCount <= 0) return false;
    attempt.at = Math.max(0, Math.min(questionCount - 1, attempt.at + delta));
    return attempt.at;
  }
  function jump(attempt, index, questionCount) {
    if (!attempt || !Number.isInteger(index) || index < 0 || index >= questionCount) return false;
    attempt.at = index;
    return true;
  }
  function score(attempt, questions) {
    if (!attempt || answeredCount(attempt, questions) !== questions.length) return null;
    var correct = 0;
    for (var i = 0; i < attempt.ids.length; i++) {
      var question = questionAt(attempt, questions, i);
      if (question && attempt.answers[question.id] === question.correct) correct++;
    }
    return correct;
  }
  return Object.freeze({ normalize: normalize, questionAt: questionAt, isAnswered: isAnswered, answeredCount: answeredCount, unanswered: unanswered, answer: answer, move: move, jump: jump, score: score });
});