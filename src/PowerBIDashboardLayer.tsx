import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  CheckCircle2,
  Circle,
  Maximize2,
  Moon,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';

interface AssessmentAttempt {
  score?: number;
  passed?: boolean;
}

interface PhaseState {
  passed?: boolean;
  xpEarned?: number;
  attempts?: AssessmentAttempt[];
}

interface DailySections {
  topics?: boolean;
  simulator?: boolean;
  notes?: boolean;
  placement?: boolean;
  assignment?: boolean;
}

interface LearnerState {
  name?: string;
  start?: number | null;
  done?: number[];
  xp?: number;
  dayAwards?: Record<string, boolean>;
  dailySections?: Record<string, DailySections>;
  assessments?: Record<string, { pre?: PhaseState; post?: PhaseState }>;
  wheel?: Record<string, { seen?: unknown[]; correct?: number }>;
  mockTests?: Record<string, { attempts?: AssessmentAttempt[]; xpAwarded?: boolean }>;
  finalAssessment?: { attempts?: AssessmentAttempt[]; passed?: boolean; xpAwarded?: boolean };
  _legacyDayRecords?: Record<string, { preBest?: number; postBest?: number; completedSections?: number }>;
}

declare global {
  interface Window {
    openDay?: (day: number, refresh?: boolean) => void;
    firebaseGetDailyFeedback?: (day: number) => { contentRating?: number; deliveryRating?: number } | null;
    firebaseGetDailyAttendance?: (day: number) => { punchedInAt?: unknown; punchedOutAt?: unknown } | null;
    firebaseIsAdmin?: boolean;
    portalIndiaNow?: (value?: number) => { dateKey: string; hour: number; minute: number; minutes: number };
  }
}

const MODULES = [
  { index: 0, code: 'M1', domain: 'cloud', label: 'Cloud', full: 'Cloud Computing' },
  { index: 1, code: 'M2', domain: 'security', label: 'Security', full: 'Security & Industry 5.0' },
  { index: 2, code: 'M3', domain: 'ai', label: 'AI & GenAI', full: 'AI & Generative AI' },
  { index: 3, code: 'M4', domain: 'iot', label: 'IoT & Chain', full: 'IoT & Blockchain' },
  { index: 4, code: 'M5', domain: 'future', label: 'Future Tech', full: 'Immersive & Future Tech' },
];

type StatusFilter = 'all' | 'open' | 'done' | 'locked';
type DomainFilter = 'all' | 'cloud' | 'security' | 'ai' | 'iot' | 'future';
type MetricView = 'sections' | 'scores' | 'xp';
type FocusVisual = null | 'bar' | 'donut' | 'matrix';

function readLearnerState(): LearnerState {
  try {
    const raw = localStorage.getItem('fieldGuideState');
    return raw ? (JSON.parse(raw) as LearnerState) : {};
  } catch {
    return {};
  }
}

function bestPercent(phase: PhaseState | undefined, maxScore: number): number {
  if (!phase?.attempts?.length) return 0;
  const best = Math.max(...phase.attempts.map((a) => Number(a.score) || 0));
  return Math.min(100, Math.round((best / maxScore) * 100));
}

function computeModuleMetrics(state: LearnerState) {
  return MODULES.map((m) => {
    const key = String(m.index);
    const sec = state.dailySections?.[key] || {};
    const assess = state.assessments?.[key] || {};
    const wheel = state.wheel?.[key] || {};
    const mock = state.mockTests?.[key] || {};
    const fb = window.firebaseGetDailyFeedback?.(m.index);
    const att = window.firebaseGetDailyAttendance?.(m.index);
    const hasFeedback =
      !!fb &&
      Number(fb.contentRating) >= 1 &&
      Number(fb.contentRating) <= 5 &&
      Number(fb.deliveryRating) >= 1 &&
      Number(fb.deliveryRating) <= 5;
    const hasAttendance = !!att?.punchedInAt;

    const wheelSeen = Array.isArray(wheel.seen) ? wheel.seen.length : 0;
    const wheelDone = wheelSeen >= 25;
    const prePassed = !!assess.pre?.passed;
    const postPassed = !!assess.post?.passed;
    const mockPassed = !!(mock.attempts || []).some((a) => !!a.passed);

    const completedCount = [
      !!sec.topics,
      !!sec.simulator,
      !!sec.notes,
      !!sec.placement,
      !!sec.assignment,
      prePassed,
      postPassed,
      wheelDone,
      hasFeedback,
    ].filter(Boolean).length;

    const legacyDay = state._legacyDayRecords?.[String(m.index + 1)];
    const prePct = Math.max(
      bestPercent(assess.pre, 50),
      Math.min(100, Math.round(((Number(legacyDay?.preBest) || 0) / 50) * 100))
    );
    const postPct = Math.max(
      bestPercent(assess.post, 50),
      Math.min(100, Math.round(((Number(legacyDay?.postBest) || 0) / 50) * 100))
    );

    const awardXp = state.dayAwards?.[key] ? 300 : 0;
    const assessXp = (Number(assess.pre?.xpEarned) || 0) + (Number(assess.post?.xpEarned) || 0);
    const wheelXp = (Number(wheel.correct) || 0) * 5;
    const mockXp = mock.xpAwarded ? 20 : 0;
    const finalXp = m.index === 4 && state.finalAssessment?.xpAwarded ? 50 : 0;
    const totalXp = awardXp + assessXp + wheelXp + mockXp + finalXp;

    return {
      ...m,
      sections: {
        topics: !!sec.topics,
        simulator: !!sec.simulator,
        notes: !!sec.notes,
        placement: !!sec.placement,
        assignment: !!sec.assignment,
        pre: prePassed,
        post: postPassed,
        wheel: wheelDone,
        feedback: hasFeedback,
      },
      hasAttendance,
      mockPassed,
      completedCount,
      wheelSeen,
      prePct,
      postPct,
      totalXp,
      awardXp,
      assessXp,
      wheelXp,
      bonusXp: mockXp + finalXp,
      isComplete: !!state.done?.includes(m.index) || !!state.dayAwards?.[key],
    };
  });
}

function applyModuleSlicers(statusFilter: StatusFilter, domainFilter: DomainFilter) {
  const cards = document.querySelectorAll<HTMLElement>('#days .daycard');
  cards.forEach((card) => {
    const idx = Number(card.dataset.pbiModule ?? -1);
    const status = card.dataset.pbiStatus || 'open';
    const domain = MODULES[idx]?.domain || '';
    const matchStatus = statusFilter === 'all' || status === statusFilter;
    const matchDomain = domainFilter === 'all' || domain === domainFilter;
    card.classList.toggle('pbi-hidden-by-slicer', !(matchStatus && matchDomain));
  });
}

function decorateLeaderboardBars() {
  const rows = Array.from(document.querySelectorAll<HTMLElement>('#dailyLeaderboardRows .daily-leaderboard-row'));
  if (!rows.length) return;
  const xps = rows.map((row) => {
    const txt = row.querySelector('.daily-leaderboard-xp')?.textContent || '0';
    return Number(txt.replace(/[^0-9.]/g, '')) || 0;
  });
  const maxXp = Math.max(1, ...xps);
  rows.forEach((row, idx) => {
    const pct = Math.max(6, Math.round((xps[idx] / maxXp) * 100));
    row.style.setProperty('--pbi-bar-pct', `${pct}%`);
  });
}

export const PowerBIDashboardLayer: React.FC = () => {
  const [state, setState] = useState<LearnerState>(() => readLearnerState());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [domainFilter, setDomainFilter] = useState<DomainFilter>('all');
  const [metricView, setMetricView] = useState<MetricView>('sections');
  const [focusVisual, setFocusVisual] = useState<FocusVisual>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pbiThemeMode') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('pbiThemeMode', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const syncState = () => {
      setState(readLearnerState());
      requestAnimationFrame(() => applyModuleSlicers(statusFilter, domainFilter));
    };

    window.addEventListener('pbi:state-updated', syncState);
    window.addEventListener('storage', syncState);
    const interval = window.setInterval(syncState, 2500);

    return () => {
      window.removeEventListener('pbi:state-updated', syncState);
      window.removeEventListener('storage', syncState);
      window.clearInterval(interval);
    };
  }, [statusFilter, domainFilter]);

  useEffect(() => {
    applyModuleSlicers(statusFilter, domainFilter);
  }, [statusFilter, domainFilter, state]);

  useEffect(() => {
    const lbRoot = document.getElementById('dailyLeaderboardRows');
    if (!lbRoot) return;
    decorateLeaderboardBars();
    const observer = new MutationObserver(() => decorateLeaderboardBars());
    observer.observe(lbRoot, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  const moduleRows = useMemo(() => computeModuleMetrics(state), [state]);

  const totals = useMemo(() => {
    const completedModules = moduleRows.filter((r) => r.isComplete).length;
    const totalSectionsDone = moduleRows.reduce((s, r) => s + r.completedCount, 0);
    const feedbackCount = moduleRows.filter((r) => r.sections.feedback).length;
    const attendanceTodayCount = moduleRows.filter((r) => r.hasAttendance).length;
    const mockPassedCount = moduleRows.filter((r) => r.mockPassed).length;
    const awardXp = moduleRows.reduce((s, r) => s + r.awardXp, 0);
    const assessXp = moduleRows.reduce((s, r) => s + r.assessXp, 0);
    const wheelXp = moduleRows.reduce((s, r) => s + r.wheelXp, 0);
    const bonusXp = moduleRows.reduce((s, r) => s + r.bonusXp, 0);
    const trackedXp = awardXp + assessXp + wheelXp + bonusXp;
    const reportedXp = Math.max(trackedXp, Number(state.xp) || 0);
    const legacyXp = Math.max(0, reportedXp - trackedXp);
    const completionPct = Math.round((totalSectionsDone / 45) * 100);
    return {
      completedModules,
      totalSectionsDone,
      feedbackCount,
      attendanceTodayCount,
      mockPassedCount,
      completionPct,
      awardXp,
      assessXp,
      wheelXp,
      bonusXp,
      legacyXp,
      reportedXp,
    };
  }, [moduleRows, state.xp]);

  const headerHost = document.getElementById('pbiHeaderActionsHost');
  const slicerHost = document.getElementById('pbiSlicerHost');
  const visualsHost = document.getElementById('pbiVisualsHost');

  const isFiltered = statusFilter !== 'all' || domainFilter !== 'all' || metricView !== 'sections';

  const renderBarChart = (expanded = false) => {
    const w = 640;
    const h = expanded ? 280 : 210;
    const left = 44;
    const top = 16;
    const plotW = 576;
    const plotH = h - 54;
    const maxVal = metricView === 'sections' ? 9 : metricView === 'scores' ? 100 : Math.max(400, ...moduleRows.map((r) => r.totalXp));
    const ticks = metricView === 'sections' ? [0, 3, 6, 9] : metricView === 'scores' ? [0, 25, 50, 75, 100] : [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];
    const groupW = plotW / moduleRows.length;

    return (
      <div>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Module performance clustered bar chart"
        >
          {ticks.map((tick) => {
            const y = top + plotH - (tick / maxVal) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={left}
                  y1={y}
                  x2={left + plotW}
                  y2={y}
                  stroke="var(--pbi-border)"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--pbi-muted)"
                  fontSize="10"
                  fontFamily="DM Mono, monospace"
                >
                  {metricView === 'scores' ? `${tick}%` : tick}
                </text>
              </g>
            );
          })}

          {moduleRows.map((row, idx) => {
            const gx = left + idx * groupW;
            const dimmed = domainFilter !== 'all' && row.domain !== domainFilter;
            const barOpacity = dimmed ? 0.28 : 1;

            if (metricView === 'scores') {
              const barW = 22;
              const gap = 6;
              const startX = gx + (groupW - (barW * 2 + gap)) / 2;
              const preH = Math.max(3, (row.prePct / 100) * plotH);
              const postH = Math.max(3, (row.postPct / 100) * plotH);

              return (
                <g
                  key={row.code}
                  style={{ cursor: 'pointer', opacity: barOpacity }}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => window.openDay?.(row.index)}
                >
                  <rect
                    x={startX}
                    y={top + plotH - preH}
                    width={barW}
                    height={preH}
                    rx={2}
                    fill="var(--pbi-cobalt)"
                  >
                    <title>{`${row.full} Pre-Assessment: ${row.prePct}%`}</title>
                  </rect>
                  <rect
                    x={startX + barW + gap}
                    y={top + plotH - postH}
                    width={barW}
                    height={postH}
                    rx={2}
                    fill="var(--pbi-teal)"
                  >
                    <title>{`${row.full} Post-Assessment: ${row.postPct}%`}</title>
                  </rect>
                  <text
                    x={gx + groupW / 2}
                    y={top + plotH + 18}
                    textAnchor="middle"
                    fill="var(--pbi-ink)"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {row.code} · {row.label}
                  </text>
                </g>
              );
            }

            const value = metricView === 'sections' ? row.completedCount : row.totalXp;
            const barW = 36;
            const startX = gx + (groupW - barW) / 2;
            const barH = Math.max(3, (value / maxVal) * plotH);
            const fill =
              metricView === 'sections'
                ? row.isComplete
                  ? 'var(--pbi-teal)'
                  : 'var(--pbi-cobalt)'
                : 'var(--pbi-gold)';

            return (
              <g
                key={row.code}
                style={{ cursor: 'pointer', opacity: barOpacity }}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => window.openDay?.(row.index)}
              >
                <rect
                  x={startX}
                  y={top + plotH - barH}
                  width={barW}
                  height={barH}
                  rx={2}
                  fill={fill}
                >
                  <title>
                    {metricView === 'sections'
                      ? `${row.full}: ${row.completedCount} of 9 sections completed`
                      : `${row.full}: ${row.totalXp} XP earned`}
                  </title>
                </rect>
                <text
                  x={startX + barW / 2}
                  y={top + plotH - barH - 6}
                  textAnchor="middle"
                  fill="var(--pbi-muted)"
                  fontSize="10"
                  fontFamily="DM Mono, monospace"
                >
                  {metricView === 'sections' ? `${value}/9` : value}
                </text>
                <text
                  x={gx + groupW / 2}
                  y={top + plotH + 18}
                  textAnchor="middle"
                  fill="var(--pbi-ink)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {row.code} · {row.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-[var(--pbi-border)]">
          <div className="pbi-legend !mt-0">
            {metricView === 'scores' ? (
              <>
                <span className="pbi-legend-item">
                  <i className="pbi-legend-swatch" style={{ background: 'var(--pbi-cobalt)' }} />
                  Pre-Assessment Best %
                </span>
                <span className="pbi-legend-item">
                  <i className="pbi-legend-swatch" style={{ background: 'var(--pbi-teal)' }} />
                  Post-Assessment Best %
                </span>
              </>
            ) : metricView === 'sections' ? (
              <>
                <span className="pbi-legend-item">
                  <i className="pbi-legend-swatch" style={{ background: 'var(--pbi-cobalt)' }} />
                  In Progress
                </span>
                <span className="pbi-legend-item">
                  <i className="pbi-legend-swatch" style={{ background: 'var(--pbi-teal)' }} />
                  Module Completed (9/9)
                </span>
              </>
            ) : (
              <span className="pbi-legend-item">
                <i className="pbi-legend-swatch" style={{ background: 'var(--pbi-gold)' }} />
                Earned Module XP
              </span>
            )}
          </div>
          <span className="text-xs text-[var(--pbi-muted)] pbi-num">
            {hoveredIndex !== null
              ? `${moduleRows[hoveredIndex].full} · ${moduleRows[hoveredIndex].completedCount}/9 sections · ${moduleRows[hoveredIndex].totalXp} XP`
              : 'Click any module bar to drill into lesson'}
          </span>
        </div>
      </div>
    );
  };

  const renderDonutVisual = () => {
    const pct = totals.completionPct;
    const radius = 52;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (pct / 100) * circumference;

    const xpItems = [
      { label: 'Module Awards', value: totals.awardXp, color: 'var(--pbi-teal)' },
      { label: 'Pre & Post Tests', value: totals.assessXp, color: 'var(--pbi-cobalt)' },
      { label: 'Spin Wheel', value: totals.wheelXp, color: 'var(--pbi-gold)' },
      { label: 'Mock & Final', value: totals.bonusXp, color: 'var(--pbi-violet)' },
      ...(totals.legacyXp > 0 ? [{ label: 'Prior Synced XP', value: totals.legacyXp, color: '#64748b' }] : []),
    ];

    return (
      <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-4 items-center my-auto py-2">
        <div className="relative w-[132px] h-[132px] mx-auto">
          <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90" role="img" aria-label={`Overall completion ${pct}%`}>
            <circle cx="66" cy="66" r={radius} fill="none" stroke="var(--pbi-border)" strokeWidth="14" />
            <circle
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke="var(--pbi-teal)"
              strokeWidth="14"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="butt"
              style={{ transition: 'stroke-dashoffset 0.35s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <strong className="text-2xl font-extrabold pbi-num text-[var(--pbi-ink)]" style={{ fontFamily: 'Manrope, sans-serif' }}>
              {pct}%
            </strong>
            <span className="text-[11px] text-[var(--pbi-muted)] pbi-num">
              {totals.totalSectionsDone} / 45 tasks
            </span>
          </div>
        </div>

        <div className="grid gap-2">
          {xpItems.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded border border-[var(--pbi-border)] bg-[var(--pbi-surface-alt)]"
            >
              <span className="inline-flex items-center gap-2 text-xs text-[var(--pbi-ink-secondary)]">
                <i className="w-2.5 h-2.5 rounded-[2px] inline-block" style={{ background: item.color }} />
                {item.label}
              </span>
              <strong className="text-xs font-mono pbi-num text-[var(--pbi-ink)]">{item.value} XP</strong>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderMatrixVisual = () => {
    const filteredRows = moduleRows.filter((r) => domainFilter === 'all' || r.domain === domainFilter);
    const cols: Array<{ key: keyof (typeof moduleRows)[number]['sections']; label: string }> = [
      { key: 'topics', label: 'Topics' },
      { key: 'simulator', label: 'Simulator' },
      { key: 'notes', label: 'Notes' },
      { key: 'placement', label: 'Placement' },
      { key: 'assignment', label: 'Assignment' },
      { key: 'pre', label: 'Pre-Test' },
      { key: 'post', label: 'Post-Test' },
      { key: 'wheel', label: 'Wheel 25' },
      { key: 'feedback', label: 'Feedback' },
    ];

    return (
      <div className="pbi-matrix-wrap">
        <table className="pbi-matrix-table">
          <thead>
            <tr>
              <th>Module</th>
              {cols.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
              <th>Score Total</th>
            </tr>
          </thead>
          <tbody>
            {filteredRows.map((row) => (
              <tr
                key={row.code}
                className="pbi-matrix-row"
                onClick={() => window.openDay?.(row.index)}
                title={`Open ${row.full}`}
              >
                <td>
                  <span className="font-mono text-xs text-[var(--pbi-muted)] mr-1.5">{row.code}</span>
                  <span>{row.full}</span>
                </td>
                {cols.map((c) => {
                  const done = row.sections[c.key];
                  return (
                    <td key={c.key}>
                      {done ? (
                        <span className="pbi-cell-done">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : (
                        <span className="pbi-cell-pending">
                          <Circle className="w-3 h-3" />
                        </span>
                      )}
                    </td>
                  );
                })}
                <td className="font-mono pbi-num font-bold text-[var(--pbi-ink)]">
                  {row.completedCount} / 9
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <>
      {headerHost &&
        createPortal(
          <div className="pbi-header-actions flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-[var(--pbi-border)] bg-[var(--pbi-surface-alt)] text-[var(--pbi-ink)] hover:bg-[var(--pbi-surface-hover)] whitespace-nowrap shrink-0"
              aria-label={darkMode ? 'Switch to Power BI Light Canvas' : 'Switch to Power BI Dark Canvas'}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5 text-[var(--pbi-gold)]" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Light Canvas' : 'Dark Canvas'}</span>
            </button>
          </div>,
          headerHost
        )}

      {slicerHost &&
        createPortal(
          <section className="pbi-slicer-bar" aria-label="Power BI report slicers">
            <div className="pbi-slicer-groups">
              <div className="pbi-slicer-group">
                <span className="pbi-slicer-label">Status</span>
                <div className="pbi-segmented" role="group" aria-label="Filter modules by status">
                  {(
                    [
                      ['all', 'All (5)'],
                      ['open', 'Open'],
                      ['done', 'Completed'],
                      ['locked', 'Locked'],
                    ] as Array<[StatusFilter, string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      className={statusFilter === val ? 'is-active' : ''}
                      aria-pressed={statusFilter === val}
                      onClick={() => setStatusFilter(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pbi-slicer-group">
                <label className="pbi-slicer-label" htmlFor="pbiDomainSlicer">
                  Domain
                </label>
                <select
                  id="pbiDomainSlicer"
                  className="pbi-slicer-select"
                  value={domainFilter}
                  onChange={(e) => setDomainFilter(e.target.value as DomainFilter)}
                >
                  <option value="all">All Domains</option>
                  {MODULES.map((m) => (
                    <option key={m.domain} value={m.domain}>
                      {m.code} · {m.full}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pbi-slicer-group">
                <span className="pbi-slicer-label">Chart Metric</span>
                <div className="pbi-segmented" role="group" aria-label="Switch primary visual metric">
                  {(
                    [
                      ['sections', 'Sections (0–9)'],
                      ['scores', 'Pre vs Post %'],
                      ['xp', 'Module XP'],
                    ] as Array<[MetricView, string]>
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      className={metricView === val ? 'is-active' : ''}
                      aria-pressed={metricView === val}
                      onClick={() => setMetricView(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isFiltered && (
              <button
                type="button"
                className="pbi-reset-btn inline-flex items-center gap-1.5"
                onClick={() => {
                  setStatusFilter('all');
                  setDomainFilter('all');
                  setMetricView('sections');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset slicers
              </button>
            )}
          </section>,
          slicerHost
        )}

      {visualsHost &&
        createPortal(
          <section className="pbi-visuals-section" aria-label="Power BI Telemetry Visuals">
            <article className="pbi-tile pbi-tile--span7">
              <header className="pbi-tile-head">
                <div>
                  <h3 className="pbi-tile-title">Module mastery &amp; assessment telemetry</h3>
                  <p className="pbi-tile-sub">
                    {metricView === 'sections'
                      ? 'Completed sections per module (9 required steps)'
                      : metricView === 'scores'
                        ? 'Best Pre-Assessment vs. Post-Assessment score (%)'
                        : 'XP earned across modules, assessments, and wheel'}
                  </p>
                </div>
                <div className="pbi-tile-actions">
                  <button
                    type="button"
                    className="pbi-icon-btn"
                    title="Focus mode"
                    aria-label="Expand module chart in focus mode"
                    onClick={() => setFocusVisual('bar')}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>
              {renderBarChart(false)}
            </article>

            <article className="pbi-tile pbi-tile--span5">
              <header className="pbi-tile-head">
                <div>
                  <h3 className="pbi-tile-title">Sprint readiness &amp; XP composition</h3>
                  <p className="pbi-tile-sub">
                    {totals.completedModules} of 5 modules · {totals.reportedXp} XP · {totals.feedbackCount}/5 feedback · {totals.mockPassedCount}/5 mocks
                  </p>
                </div>
                <div className="pbi-tile-actions">
                  <button
                    type="button"
                    className="pbi-icon-btn"
                    title="Focus mode"
                    aria-label="Expand readiness donut in focus mode"
                    onClick={() => setFocusVisual('donut')}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>
              {renderDonutVisual()}
            </article>

            <article className="pbi-tile pbi-tile--span12">
              <header className="pbi-tile-head">
                <div>
                  <h3 className="pbi-tile-title">Curriculum completion matrix</h3>
                  <p className="pbi-tile-sub">
                    Click any row to open that module and finish remaining tasks.
                  </p>
                </div>
                <div className="pbi-tile-actions">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[var(--pbi-muted)] mr-1">
                    <BarChart3 className="w-3.5 h-3.5" />
                    {totals.totalSectionsDone}/45 tasks
                  </span>
                  <button
                    type="button"
                    className="pbi-icon-btn"
                    title="Focus mode"
                    aria-label="Expand curriculum matrix in focus mode"
                    onClick={() => setFocusVisual('matrix')}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </header>
              {renderMatrixVisual()}
            </article>
          </section>,
          visualsHost
        )}

      {focusVisual &&
        createPortal(
          <div
            className="pbi-focus-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Power BI Focus Mode"
            onClick={(e) => {
              if (e.target === e.currentTarget) setFocusVisual(null);
            }}
          >
            <div className="pbi-focus-dialog">
              <header className="pbi-tile-head">
                <div>
                  <h3 className="pbi-tile-title">
                    {focusVisual === 'bar'
                      ? 'Focus View · Module Mastery & Assessment Telemetry'
                      : focusVisual === 'donut'
                        ? 'Focus View · Sprint Readiness & XP Composition'
                        : 'Focus View · Curriculum Completion Matrix'}
                  </h3>
                  <p className="pbi-tile-sub">Live learner telemetry from saved workspace progress</p>
                </div>
                <button
                  type="button"
                  className="pbi-icon-btn"
                  aria-label="Exit focus mode"
                  onClick={() => setFocusVisual(null)}
                >
                  <X className="w-4 h-4" />
                </button>
              </header>
              {focusVisual === 'bar' && renderBarChart(true)}
              {focusVisual === 'donut' && renderDonutVisual()}
              {focusVisual === 'matrix' && renderMatrixVisual()}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
