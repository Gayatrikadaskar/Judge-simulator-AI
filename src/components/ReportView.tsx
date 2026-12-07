import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckSquare,
  Download,
  Info,
  Lightbulb,
  RotateCcw,
  Save,
  Square,
} from 'lucide-react';
import { JUDGE_PROFILES } from '../constants/judges.ts';
import { saveSimulationSession } from '../services/api.ts';
import type { SimulationSession } from '../types.ts';
import { downloadSimulationPdf } from '../utils/pdfExport.ts';
import { CircularReadinessGauge, PillarBreakdownBars } from './Charts.tsx';
import type { AppRoute } from './Navbar.tsx';

interface ReportViewProps {
  session: SimulationSession;
  onSessionUpdate: (updated: SimulationSession) => void;
  onOpenCoach: () => void;
  onPracticeAgain: (sim: SimulationSession) => void;
  onNavigate: (route: AppRoute) => void;
}

export function ReportView({
  session,
  onSessionUpdate,
  onOpenCoach,
  onPracticeAgain,
  onNavigate,
}: ReportViewProps) {
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const report = session.report;
  if (!report) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-16 text-center">
        <p className="text-slate-300">No final evaluation report available for this simulation yet.</p>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="mt-4 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const handleToggleChecklist = async (itemId: string) => {
    const updatedReport = {
      ...report,
      preparationChecklist: report.preparationChecklist.map((item) =>
        item.id === itemId ? { ...item, completed: !item.completed } : item
      ),
    };
    const updatedSession = { ...session, report: updatedReport };
    onSessionUpdate(updatedSession);
    try {
      await saveSimulationSession(updatedSession);
    } catch {
      // Keep UI responsive
    }
  };

  const handleSaveReport = async () => {
    setSaving(true);
    setSaveMessage(null);
    try {
      const saved = await saveSimulationSession(session);
      onSessionUpdate(saved);
      setSaveMessage('Report saved to your history.');
    } catch {
      setSaveMessage('Unable to save report right now.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Action Buttons */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
            Pitch Readiness Report
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {session.project.projectName}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            {session.mode === 'panel' ? 'Panel Interview' : 'One Judge at a Time'} ·{' '}
            <span className="capitalize">{session.language}</span> ·{' '}
            {new Date(session.updatedAt).toLocaleDateString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadSimulationPdf(session)}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Download PDF Report</span>
          </button>

          <button
            type="button"
            onClick={handleSaveReport}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            {saveMessage ? <Check className="h-4 w-4 text-emerald-400" /> : <Save className="h-4 w-4" />}
            <span>{saving ? 'Saving...' : 'Save Report'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCoach}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
          >
            <Lightbulb className="h-4 w-4" />
            <span>Improvement Coach</span>
          </button>

          <button
            type="button"
            onClick={() => onPracticeAgain(session)}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Practice Again</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Dashboard</span>
          </button>
        </div>
      </div>

      {saveMessage && (
        <p className="mt-3 text-xs font-medium text-emerald-400">{saveMessage}</p>
      )}

      {/* Practice Disclaimer */}
      <div className="mt-6 flex items-start gap-3 rounded-xl border border-white/10 bg-[#0B1324] px-4 py-3 text-xs text-slate-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
        <span>{report.practiceDisclaimer}</span>
      </div>

      {/* Overall Score & Breakdown Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#101A30] p-8 lg:col-span-4">
          <CircularReadinessGauge
            score={report.overallScore}
            category={report.readinessCategory}
          />
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#101A30] p-6 sm:p-8 lg:col-span-8">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Rubric Breakdown (100 Points)
            </h2>
            <div className="mt-5">
              <PillarBreakdownBars
                technicalScore={report.technicalScore}
                businessScore={report.businessScore}
                impactScore={report.impactScore}
                communicationScore={report.communicationScore}
              />
            </div>
          </div>

          <div className="mt-6 border-t border-white/10 pt-5">
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Project Summary
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-200">{report.projectSummary}</p>
          </div>
        </div>
      </div>

      {/* Judge Verdicts */}
      <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {(['technical', 'business', 'impact'] as const).map((role) => {
          const j = JUDGE_PROFILES[role];
          return (
            <div key={role} className="rounded-xl border border-white/10 bg-[#101A30] p-5">
              <div className="flex items-center gap-3">
                <img
                  src={j.avatar}
                  alt={j.title}
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-lg object-cover border border-white/10"
                />
                <div>
                  <p className="font-display text-sm font-bold text-white">{j.title}</p>
                  <p className="text-xs text-slate-400">{j.name}</p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                {report.judgeVerdicts[role]}
              </p>
            </div>
          );
        })}
      </section>

      {/* Strengths, Weaknesses, Missing Info, Improvements */}
      <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <h2 className="font-display text-base font-bold text-emerald-400">Strengths</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {report.strengths.map((s) => (
              <li key={s}>• {s}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <h2 className="font-display text-base font-bold text-red-400">Weaknesses</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {report.weaknesses.map((w) => (
              <li key={w}>• {w}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <h2 className="font-display text-base font-bold text-amber-400">Missing Information</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {report.missingInformation.map((m) => (
              <li key={m}>• {m}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <h2 className="font-display text-base font-bold text-blue-400">
            Recommended Improvements
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-200">
            {report.recommendedImprovements.map((r, i) => (
              <li key={r}>
                <span className="font-mono text-xs text-slate-400 mr-2">{i + 1}.</span>
                {r}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Final Preparation Checklist */}
      <section className="mt-8 rounded-xl border border-white/10 bg-[#101A30] p-6">
        <h2 className="font-display text-lg font-bold text-white">Final Preparation Checklist</h2>
        <p className="mt-1 text-xs text-slate-400">
          Track action items before your live hackathon presentation.
        </p>
        <div className="mt-4 divide-y divide-white/10">
          {report.preparationChecklist.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleToggleChecklist(item.id)}
              className="flex w-full items-center justify-between gap-4 py-3 text-left hover:bg-white/[0.02] cursor-pointer"
            >
              <div className="flex items-start gap-3">
                {item.completed ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span
                  className={`text-sm ${
                    item.completed ? 'line-through text-slate-500' : 'text-slate-200'
                  }`}
                >
                  {item.task}
                </span>
              </div>
              <span className="text-xs font-medium uppercase text-slate-400 whitespace-nowrap">
                {item.priority}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Complete Q&A Transcript */}
      <section className="mt-8 rounded-xl border border-white/10 bg-[#101A30] p-6">
        <h2 className="font-display text-lg font-bold text-white">
          Questions Asked &amp; Answer Evaluations
        </h2>
        <div className="mt-5 space-y-5">
          {session.turns.map((turn) => (
            <div key={turn.id} className="rounded-xl border border-white/10 bg-[#0B1324] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-blue-400">
                  Q{turn.questionNumber} · {JUDGE_PROFILES[turn.judgeRole].title} · {turn.category}
                  {turn.isFollowUp ? ' (Follow-up)' : ''}
                </p>
                <span className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                  {turn.evaluation.score} / 10
                </span>
              </div>
              <p className="mt-2 font-display text-base font-semibold text-white">
                {turn.question}
              </p>
              <div className="mt-3 rounded-lg border border-white/10 bg-[#101A30] p-3.5">
                <p className="text-xs font-medium text-slate-400">Your Answer</p>
                <p className="mt-1 text-sm text-slate-200">{turn.userAnswer}</p>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                <div>
                  <span className="font-semibold text-emerald-400">Good: </span>
                  <span className="text-slate-300">{turn.evaluation.whatWasGood}</span>
                </div>
                <div>
                  <span className="font-semibold text-red-400">Missing: </span>
                  <span className="text-slate-300">{turn.evaluation.whatWasMissing}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
