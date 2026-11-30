(function () {
  "use strict";

  const toolGroups = [
    { title: "Everyday assistants", tools: [
      ["ChatGPT", "Explain concepts, brainstorm, draft, analyze files and build first-pass plans.", "https://chatgpt.com/"],
      ["Google Gemini", "Explore ideas, summarize content and work with Google tools where enabled.", "https://gemini.google.com/"],
      ["Claude", "Work through long documents, writing, analysis and coding conversations.", "https://claude.ai/"],
      ["Microsoft Copilot", "Draft, summarize and explore work across Microsoft tools.", "https://www.microsoft.com/en-us/copilot/"],
      ["Perplexity", "Research questions and follow source links to verify claims.", "https://www.perplexity.ai/"]
    ]},
    { title: "Research, notes and writing", tools: [
      ["Gemini Notebook", "Organize source documents and ask questions grounded in your materials.", "https://notebooklm.google.com/"],
      ["Elicit", "Find and synthesize academic literature for research questions.", "https://elicit.com/"],
      ["scite", "Explore how papers are cited and inspect supporting or contrasting evidence.", "https://scite.ai/"],
      ["Notion AI", "Turn notes into summaries, action lists, drafts and structured knowledge.", "https://www.notion.so/product/ai"],
      ["Grammarly", "Improve clarity, tone and correctness in professional writing.", "https://www.grammarly.com/ai"]
    ]},
    { title: "Images and visual design", tools: [
      ["Adobe Firefly", "Generate or edit images, design directions, video and audio assets.", "https://firefly.adobe.com/"],
      ["Canva Magic Studio", "Create and edit posters, diagrams, presentations and social visuals.", "https://www.canva.com/magic/"],
      ["Midjourney", "Explore image styles and concept art from detailed prompts.", "https://www.midjourney.com/"],
      ["Ideogram", "Generate visual concepts and layouts, including text-forward designs.", "https://ideogram.ai/"]
    ]},
    { title: "Video, audio and presentations", tools: [
      ["Runway", "Generate and edit short video clips for explainers and prototypes.", "https://runwayml.com/"],
      ["Google Flow", "Explore AI-assisted cinematic video and story workflows.", "https://labs.google/fx/tools/flow"],
      ["Synthesia", "Create presenter-led training and explainer videos.", "https://www.synthesia.io/"],
      ["ElevenLabs", "Create narration and audio for projects; use only voices you have rights to use.", "https://elevenlabs.io/"],
      ["Gamma", "Turn a brief into a presentation or visual document draft.", "https://gamma.app/"]
    ]},
    { title: "Coding, data and prototyping", tools: [
      ["GitHub Copilot", "Get code suggestions, explanations and debugging help inside supported tools.", "https://github.com/features/copilot/"],
      ["Replit", "Prototype and run small apps in a browser-based development workspace.", "https://replit.com/ai"],
      ["Cursor", "Explore AI-assisted coding and codebase navigation in an editor.", "https://www.cursor.com/"],
      ["Google Colab", "Run Python notebooks for data analysis, learning and experiments.", "https://colab.research.google.com/"]
    ]}
  ];

  const promptTemplates = [
    {
      title: "1 · Create study notes",
      type: "notes",
      prompt: "Act as a careful engineering tutor for a first-year learner. Using only this source: [paste notes, link, or topic], create a one-page study sheet with: plain-language summary, key terms, process or equations, one worked example, five recall questions and a 5-minute revision checklist. Cite the page or section beside each source-based claim. Mark anything the source does not establish as ‘verify this’; do not invent facts."
    },
    {
      title: "2 · Create an engineering image",
      type: "image",
      prompt: "Create a clean, accessible infographic explaining [engineering concept] to [audience]. Show [components] in the correct sequence with short readable labels, strong contrast, generous spacing and a clear title. Use a simple technical illustration style, no organization logos and no real-person likeness. Do not add facts that I did not provide. Also provide concise alt text and list any labels I should check before sharing."
    },
    {
      title: "3 · Plan a short video",
      type: "video",
      prompt: "Plan a 60-second video explaining [topic/use case] for [audience]. Return a 0–5 second hook, a 6-shot storyboard with camera/action notes, concise narration, on-screen captions, sound notes and a source-check list. Keep it technically accurate, accessible and easy to understand. Do not invent statistics, imitate a real person's voice or use copyrighted material without permission. End with one practical takeaway."
    },
    {
      title: "4 · Build a portfolio project",
      type: "project",
      prompt: "Help me plan a beginner engineering project for [problem] using [tools/materials/budget]. First ask about missing constraints. Then provide a problem statement, users, architecture or block-diagram description, milestones, safe simulation approach, acceptance criteria, test cases, risks and a short demo script. If you provide code, explain each part and include a README. Do not claim hardware is safe or validated until a qualified person tests it."
    },
    {
      title: "5 · Prepare for placements and daily life",
      type: "career-life",
      prompt: "Use this mode: [resume tailoring / mock interview / professional email / group discussion / study plan / daily schedule / budget checklist]. My verified context and constraints are: [paste only information I am comfortable sharing]. Ask for missing details, then create a practical checklist and first draft. For placement help, use only my real experience and the job description; never invent achievements. For daily planning, show assumptions and arithmetic, keep the plan realistic, and flag decisions I should make myself."
    }
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }
  function announce(message, error) {
    const status = document.getElementById("day3SubmissionStatus");
    if (status) {
      status.textContent = message;
      status.classList.toggle("is-error", !!error);
    }
  }
  function addStyles() {
    if (document.getElementById("day3AiStyles")) return;
    const style = document.createElement("style");
    style.id = "day3AiStyles";
    style.textContent = ".day3-ai-section{margin:0 0 18px}.day3-ai-intro{color:#64708a;font-size:12px;line-height:1.6;margin:6px 0 15px}.ai-tool-groups{display:grid;gap:13px}.ai-tool-group h4{font:700 13px Manrope;margin:0 0 9px;color:#243250}.ai-tool-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,205px),1fr));gap:9px}.ai-tool-card{border:1px solid #e6eaf2;border-radius:12px;padding:12px;background:#fbfcfe;min-width:0}.ai-tool-card strong{font-size:12px;color:#23314e}.ai-tool-card p{font-size:11px;line-height:1.5;color:#69758c;margin:5px 0 8px}.ai-tool-card a{font-size:10px;font-weight:700;color:#3159e8;text-decoration:none}.ai-tool-card a:hover{text-decoration:underline}.ai-prompt-list{display:grid;gap:11px}.ai-prompt-card{border:1px solid #e6eaf2;border-radius:13px;padding:14px;background:#fbfcfe}.ai-prompt-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.ai-prompt-head h4{font:700 13px Manrope;margin:0;color:#243250}.ai-prompt-card textarea{width:100%;min-height:138px;resize:vertical;border:1px solid #e0e5ef;border-radius:9px;padding:11px;background:#fff;color:#39445a;font:11px/1.55 'DM Sans',sans-serif}.ai-prompt-card button{border:0;border-radius:9px;padding:8px 11px;background:#edf1ff;color:#3159e8;font-size:10px;font-weight:700}.ai-guardrails{border-left:3px solid #e3ad48;background:#fff8e8;padding:11px 13px;border-radius:8px;color:#73571f;font-size:11px;line-height:1.6;margin-top:13px}.day3-submission-form{display:grid;gap:11px}.day3-submission-form label{display:grid;gap:6px;color:#48536b;font-size:11px;font-weight:700}.day3-submission-form input,.day3-submission-form select,.day3-submission-form textarea{width:100%;min-width:0;border:1px solid #dfe4ee;border-radius:9px;padding:10px 11px;color:#25314a;background:white;font:12px 'DM Sans',sans-serif}.day3-submission-form textarea{min-height:82px;resize:vertical}.day3-submission-help{font-size:10px;line-height:1.55;color:#727d91;margin:0}.day3-submission-history{display:grid;gap:9px;margin-top:15px}.day3-submission-record{border:1px solid #e6eaf2;border-radius:11px;padding:12px;background:#fff}.day3-submission-record h4{font:700 12px Manrope;margin:0 0 5px;color:#243250}.day3-submission-record p{font-size:11px;line-height:1.5;color:#59657c;margin:5px 0;overflow-wrap:anywhere}.day3-submission-record a{font-size:10px;color:#3159e8;font-weight:700}.day3-submission-status{display:inline-flex;border-radius:999px;padding:4px 8px;background:#fff3dc;color:#855f13;font:700 9px 'DM Mono',monospace;text-transform:uppercase}.day3-submission-status.reviewed{background:#e5f7ed;color:#216b49}.day3-submission-status.needs-revision{background:#fff0ed;color:#a23a2b}.day3-submission-feedback{white-space:pre-wrap;border-left:3px solid #6b83f4;padding:8px 10px;background:#f5f7ff;border-radius:0 7px 7px 0}.day3-submission-note{font-size:10px;color:#778197;line-height:1.5}.day3-submission-empty{border:1px dashed #d9deea;border-radius:10px;padding:12px;color:#778197;font-size:11px}.day3-submission-error{color:#a23a2b;font-size:11px;line-height:1.5}.admin-exercise-submissions{margin:18px 0 24px;padding:22px;background:#fff;border:1px solid #e4e8f0;border-radius:16px}.admin-exercise-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:12px}.admin-exercise-head h2{font:800 19px Manrope;margin:0;color:#1d2b49}.admin-exercise-head p{font-size:11px;color:#6f7890;line-height:1.5;margin:5px 0 0}.admin-exercise-filters{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}.admin-exercise-filters button{border:1px solid #e0e5ef;border-radius:999px;padding:7px 10px;background:#f7f8fb;color:#59667e;font-size:10px;font-weight:700}.admin-exercise-filters button.active{background:#14264b;border-color:#14264b;color:#fff}.admin-exercise-list{display:grid;gap:12px}.admin-exercise-row{border:1px solid #e7eaf0;border-radius:13px;padding:14px;display:grid;gap:10px}.admin-exercise-meta{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;align-items:start}.admin-exercise-meta strong{font-size:12px;color:#23314e}.admin-exercise-meta small{display:block;color:#778197;font-size:10px;margin-top:3px;overflow-wrap:anywhere}.admin-exercise-link{color:#3159e8;font-size:10px;font-weight:700;overflow-wrap:anywhere}.admin-exercise-note{white-space:pre-wrap;background:#f7f8fb;border-radius:8px;padding:9px;font-size:11px;color:#4e5a71;line-height:1.5}.admin-exercise-review{display:grid;grid-template-columns:minmax(0,1fr) 130px;gap:10px}.admin-exercise-review textarea{grid-column:1/-1;min-height:78px;width:100%;resize:vertical;border:1px solid #dfe4ee;border-radius:9px;padding:10px;font:11px/1.5 'DM Sans',sans-serif}.admin-exercise-review input,.admin-exercise-review select{width:100%;min-width:0;border:1px solid #dfe4ee;border-radius:9px;padding:9px;font:11px 'DM Sans',sans-serif;background:#fff}.admin-exercise-feedback{font-size:10px;color:#61708a}.admin-exercise-feedback.error{color:#a23a2b}.admin-exercise-status{color:#65718a;font-size:10px;padding:8px 0}@media(max-width:720px){.admin-exercise-submissions{padding:15px}.admin-exercise-head{display:block}.ai-tool-card{padding:11px}.ai-prompt-head{align-items:flex-start}.admin-exercise-review{grid-template-columns:1fr}.admin-exercise-review textarea{grid-column:auto}}";
    document.head.appendChild(style);
  }

  function toolkitMarkup() {
    const toolHtml = toolGroups.map(function (group) {
      const cards = group.tools.map(function (tool) {
        return '<article class="ai-tool-card"><strong>' + esc(tool[0]) + '</strong><p>' + esc(tool[1]) + '</p><a href="' + esc(tool[2]) + '" target="_blank" rel="noopener noreferrer">Open official tool ↗</a></article>';
      }).join("");
      return '<div class="ai-tool-group"><h4>' + esc(group.title) + '</h4><div class="ai-tool-grid">' + cards + '</div></div>';
    }).join("");
    const promptHtml = promptTemplates.map(function (item, index) {
      return '<article class="ai-prompt-card"><div class="ai-prompt-head"><h4>' + esc(item.title) + '</h4><button type="button" data-copy-ai-prompt="' + index + '">Copy prompt</button></div><textarea readonly aria-label="' + esc(item.title) + ' prompt">' + esc(item.prompt) + '</textarea></article>';
    }).join("");
    return '<section class="panel day3-ai-section" id="day3AiToolkit"><div class="panelhead"><div><h3>AI toolbox for engineers</h3><p class="day3-ai-intro">A practical directory across study, research, design, video, coding, career and everyday tasks. Features, access and terms vary by provider; open the official page to check current availability.</p></div><span class="status open">MODULE 03</span></div><div class="ai-tool-groups">' + toolHtml + '</div><div class="panelhead" style="margin-top:20px"><div><h3>Prompt studio · 5 reusable prompts</h3><p class="day3-ai-intro">Replace the bracketed details, review the result, and save the prompt with your exercise.</p></div></div><div class="ai-prompt-list">' + promptHtml + '</div><div class="ai-guardrails"><strong>Use AI responsibly:</strong> verify facts, calculations, code and citations; disclose AI assistance when required; do not upload passwords, private learner records, confidential company files or personal IDs. Treat generated code and safety advice as drafts that need human review.</div></section>';
  }

  function submissionMarkup() {
    return '<section class="panel day3-ai-section" id="day3ExerciseSubmission"><div class="panelhead"><div><h3>Submit a Module 3 exercise</h3><p class="day3-ai-intro">Share a document or Drive link for mentor review. You can submit notes, an image, a video, a project or a placement/everyday-life exercise.</p></div><span class="status">MENTOR REVIEW</span></div><form class="day3-submission-form" id="day3ExerciseSubmissionForm"><label>Exercise type<select name="exerciseType" required><option value="notes">Study notes</option><option value="image">Image or infographic</option><option value="video">Video explainer</option><option value="project">Project or prototype</option><option value="career-life">Placement or daily-life scenario</option></select></label><label>Short title<input name="exerciseTitle" type="text" maxlength="160" required placeholder="For example: AI-assisted IoT maintenance explainer"></label><label>Document or Drive link<input name="documentUrl" type="url" maxlength="1800" required inputmode="url" placeholder="https://docs.google.com/..."></label><label>What should the mentor review?<textarea name="learnerNote" maxlength="1200" placeholder="Share the prompt used, your contribution, sources checked, or one question for feedback."></textarea></label><p class="day3-submission-help">Use a secure https link. Grant view-only access to Mentor Kapil at kapilnarula27july@gmail.com, or use a link your course admin can open. Keep private or confidential information out of the document.</p><button class="action" type="submit">Submit for mentor review</button><p class="day3-submission-status" id="day3SubmissionStatus" role="status" aria-live="polite">Sign in with Google to submit work and receive feedback.</p></form><div class="day3-submission-history" id="day3SubmissionHistory" aria-live="polite"></div></section>';
  }

  function formatDate(value) {
    try {
      const date = value && typeof value.toDate === "function" ? value.toDate() : new Date(value);
      if (!Number.isFinite(date.getTime())) return "Just submitted";
      return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date);
    } catch (_) {
      return "Just submitted";
    }
  }

  function renderLearnerHistory() {
    const list = document.getElementById("day3SubmissionHistory");
    if (!list) return;
    const uid = window.firebaseCurrentUserUid || "";
    if (!uid) {
      list.innerHTML = '<div class="day3-submission-empty">Sign in with Google to submit an exercise. Work submitted from a guest profile stays on this device and cannot be reviewed in the admin dashboard.</div>';
      return;
    }
    const records = (window.firebaseMyExerciseSubmissions || []).filter(function (item) { return item.day === 3; });
    if (!records.length) {
      list.innerHTML = '<div class="day3-submission-empty">No Module 3 work submitted yet. After submitting, your review status and mentor feedback will appear here.</div>';
      return;
    }
    list.innerHTML = records.map(function (item) {
      const status = item.reviewStatus || "submitted";
      const statusLabel = status === "reviewed" ? "Reviewed" : status === "needs-revision" ? "Needs revision" : "Submitted";
      const score = Number.isInteger(item.reviewScore) ? '<p><strong>Mentor score:</strong> ' + item.reviewScore + ' / 100</p>' : "";
      const feedback = item.reviewFeedback ? '<p class="day3-submission-feedback"><strong>Mentor feedback:</strong> ' + esc(item.reviewFeedback) + '</p>' : "";
      return '<article class="day3-submission-record"><h4>' + esc(item.exerciseTitle || "Module 3 exercise") + '</h4><span class="day3-submission-status ' + esc(status) + '">' + statusLabel + '</span><p><a href="' + esc(item.documentUrl || "#") + '" target="_blank" rel="noopener noreferrer">Open submitted work ↗</a> · ' + formatDate(item.submittedAt) + '</p>' + (item.learnerNote ? '<p class="day3-submission-note">' + esc(item.learnerNote) + '</p>' : "") + score + feedback + '</article>';
    }).join("");
  }

  function ensureDay3Content() {
    const root = document.getElementById("dayContent");
    if (!root || !root.querySelector(".dayhero .eyebrow")) return;
    if (!root.querySelector(".dayhero .eyebrow").textContent.includes("MODULE 03")) return;
    addStyles();
    if (!document.getElementById("day3AiToolkit")) {
      const content = root.querySelector(".content-step .day-flow-content") || root.querySelector(".daybody");
      if (content) content.insertAdjacentHTML("afterbegin", toolkitMarkup());
    }
    if (!document.getElementById("day3ExerciseSubmission")) {
      const content = root.querySelector(".content-step .day-flow-content");
      if (content) content.insertAdjacentHTML("beforeend", submissionMarkup());
      else root.insertAdjacentHTML("beforeend", submissionMarkup());
    }
    renderLearnerHistory();
  }

  let activeReviewFilter = "all";
  function adminStatusLabel(status) {
    return status === "reviewed" ? "Reviewed" : status === "needs-revision" ? "Needs revision" : "Pending";
  }
  function renderAdminSubmissions() {
    const panel = document.getElementById("adminExerciseSubmissions");
    if (!panel) return;
    const error = window.firebaseAdminExerciseSubmissionError || "";
    const all = (window.firebaseAdminExerciseSubmissions || []).filter(function (item) { return item.day === 3; });
    const filtered = activeReviewFilter === "all" ? all : all.filter(function (item) {
      if (activeReviewFilter === "pending") return !item.reviewStatus || item.reviewStatus === "submitted";
      return item.reviewStatus === activeReviewFilter;
    });
    const counts = {
      pending: all.filter(function (item) { return !item.reviewStatus || item.reviewStatus === "submitted"; }).length,
      reviewed: all.filter(function (item) { return item.reviewStatus === "reviewed"; }).length,
      "needs-revision": all.filter(function (item) { return item.reviewStatus === "needs-revision"; }).length
    };
    const filters = [["all", "All · " + all.length], ["pending", "Pending · " + counts.pending], ["reviewed", "Reviewed · " + counts.reviewed], ["needs-revision", "Needs revision · " + counts["needs-revision"]]];
    const list = filtered.length ? filtered.map(function (item) {
      const status = item.reviewStatus || "submitted";
      const date = formatDate(item.submittedAt);
      const savedScore = Number.isInteger(item.reviewScore) ? item.reviewScore : "";
      return '<article class="admin-exercise-row" data-submission-id="' + esc(item.id) + '" data-learner-uid="' + esc(item.uid) + '"><div class="admin-exercise-meta"><div><strong>' + esc(item.exerciseTitle || "Module 3 exercise") + '</strong><small>' + esc(item.learnerName || "Learner") + ' · ' + esc(item.email || "") + ' · ' + date + '</small></div><span class="day3-submission-status ' + esc(status) + '">' + adminStatusLabel(status) + '</span></div><a class="admin-exercise-link" href="' + esc(item.documentUrl || "#") + '" target="_blank" rel="noopener noreferrer">Open learner document ↗</a>' + (item.learnerNote ? '<div class="admin-exercise-note">' + esc(item.learnerNote) + '</div>' : "") + '<div class="admin-exercise-review"><select data-review-status aria-label="Review status"><option value="reviewed"' + (status === "reviewed" ? " selected" : "") + '>Reviewed</option><option value="needs-revision"' + (status === "needs-revision" ? " selected" : "") + '>Needs revision</option></select><input data-review-score type="number" min="0" max="100" step="1" value="' + savedScore + '" placeholder="Score / 100" aria-label="Optional score out of 100"><textarea data-review-feedback maxlength="2000" placeholder="Write specific, constructive feedback for the learner">' + esc(item.reviewFeedback || "") + '</textarea><button class="action" type="button" data-save-exercise-review>Save and share feedback</button></div><div class="admin-exercise-feedback" role="status"></div></article>';
    }).join("") : '<div class="day3-submission-empty">' + (error ? "Submissions could not load: " + esc(error) : "No Module 3 exercise submissions yet. New learner work will appear here automatically.") + '</div>';
    panel.innerHTML = '<header class="admin-exercise-head"><div><h2>Module 3 AI exercise submissions</h2><p>Review the learner document, add an optional score and share actionable feedback. Changes sync to the learner profile and notifications.</p></div><span class="status open">LIVE REVIEW</span></header><div class="admin-exercise-filters">' + filters.map(function (filter) { return '<button type="button" data-submission-filter="' + filter[0] + '" class="' + (activeReviewFilter === filter[0] ? "active" : "") + '">' + esc(filter[1]) + '</button>'; }).join("") + '</div><div class="admin-exercise-list">' + list + '</div>';
  }

  function ensureAdminPanel() {
    if (window.firebaseIsAdmin !== true) return;
    const root = document.getElementById("firebaseAdminDashboard");
    if (!root || root.hidden) return;
    let panel = document.getElementById("adminExerciseSubmissions");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "adminExerciseSubmissions";
      panel.className = "admin-exercise-submissions";
      root.appendChild(panel);
      renderAdminSubmissions();
    }
  }

  document.addEventListener("click", async function (event) {
    const copy = event.target.closest("[data-copy-ai-prompt]");
    if (copy) {
      const index = Number(copy.getAttribute("data-copy-ai-prompt"));
      const prompt = promptTemplates[index]?.prompt;
      if (!prompt) return;
      try {
        await navigator.clipboard.writeText(prompt);
        copy.textContent = "Copied";
        window.setTimeout(function () { copy.textContent = "Copy prompt"; }, 1400);
      } catch (_) {
        const textarea = copy.closest(".ai-prompt-card")?.querySelector("textarea");
        textarea?.focus();
        textarea?.select();
        document.execCommand("copy");
        copy.textContent = "Copy selected";
      }
      return;
    }

    const filter = event.target.closest("[data-submission-filter]");
    if (filter) {
      activeReviewFilter = filter.getAttribute("data-submission-filter") || "all";
      renderAdminSubmissions();
      return;
    }

    const save = event.target.closest("[data-save-exercise-review]");
    if (save) {
      const row = save.closest(".admin-exercise-row");
      const message = row?.querySelector(".admin-exercise-feedback");
      if (!row) return;
      const feedback = row.querySelector("[data-review-feedback]")?.value.trim() || "";
      const scoreRaw = row.querySelector("[data-review-score]")?.value || "";
      const score = scoreRaw === "" ? null : Number(scoreRaw);
      const status = row.querySelector("[data-review-status]")?.value || "reviewed";
      if (feedback.length < 8) {
        if (message) { message.textContent = "Write at least 8 characters of feedback before sharing."; message.classList.add("error"); }
        return;
      }
      save.disabled = true;
      if (message) { message.textContent = "Saving review and notifying learner…"; message.classList.remove("error"); }
      try {
        await window.firebaseReviewExerciseSubmission(row.dataset.learnerUid, row.dataset.submissionId, {
          status: status,
          score: score,
          feedback: feedback,
          exerciseTitle: row.querySelector(".admin-exercise-meta strong")?.textContent || "Module 3 exercise"
        });
        if (message) { message.textContent = "Feedback shared with the learner."; message.classList.remove("error"); }
      } catch (error) {
        if (message) { message.textContent = error?.message || "Could not save this review."; message.classList.add("error"); }
      } finally {
        save.disabled = false;
      }
      return;
    }
  });

  document.addEventListener("submit", async function (event) {
    if (!event.target || event.target.id !== "day3ExerciseSubmissionForm") return;
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const submit = form.querySelector('button[type="submit"]');
    const payload = {
      day: 3,
      exerciseType: String(data.get("exerciseType") || ""),
      exerciseTitle: String(data.get("exerciseTitle") || "").trim(),
      documentUrl: String(data.get("documentUrl") || "").trim(),
      learnerNote: String(data.get("learnerNote") || "").trim()
    };
    if (!window.firebaseCurrentUserUid) {
      announce("Sign in with Google to submit work for review.", true);
      return;
    }
    if (submit) submit.disabled = true;
    announce("Submitting your work securely…", false);
    try {
      await window.firebaseSubmitExerciseSubmission(payload);
      form.reset();
      announce("Submitted. You can follow the review status and mentor feedback below.", false);
      renderLearnerHistory();
    } catch (error) {
      announce(error?.message || "Your submission could not be saved. Keep your link and try again during portal hours.", true);
    } finally {
      if (submit) submit.disabled = false;
    }
  });

  document.addEventListener("firebase-my-exercise-submissions", renderLearnerHistory);
  document.addEventListener("firebase-admin-exercise-submissions", renderAdminSubmissions);

  const existingOpenDay = window.openDay;
  if (typeof existingOpenDay === "function" && !existingOpenDay.__day3SubmissionsWrapped) {
    const wrappedOpenDay = function (day, refresh) {
      const result = existingOpenDay.apply(this, arguments);
      if (Number(day) === 2) ensureDay3Content();
      return result;
    };
    wrappedOpenDay.__day3SubmissionsWrapped = true;
    window.openDay = wrappedOpenDay;
  }

  const adminRoot = document.getElementById("firebaseAdminDashboard");
  if (adminRoot) {
    new MutationObserver(ensureAdminPanel).observe(adminRoot, { childList: true, attributes: true });
    ensureAdminPanel();
  }
  renderLearnerHistory();
})();