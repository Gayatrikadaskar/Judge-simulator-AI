import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  Loader2,
  Presentation,
  RefreshCw,
  Send,
  Target,
} from 'lucide-react';
import { JUDGE_PROFILES } from '../constants/judges.ts';
import { evaluateUserAnswer, refreshCoachPlan } from '../services/api.ts';
import type { AnswerEvaluation, SimulationSession } from '../types.ts';

interface CoachViewProps {
  session: SimulationSession;
  onSessionUpdate: (updated: SimulationSession) => void;
  onBackToReport: () => void;
}

export function CoachView({ session, onSessionUpdate, onBackToReport }: CoachViewProps) {
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive "Practice Weak Questions Again" drill state
  const [drillActive, setDrillActive] = useState(false);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillAnswer, setDrillAnswer] = useState('');
  const [drillSubmitting, setDrillSubmitting] = useState(false);
  const [drillResult, setDrillResult] = useState<AnswerEvaluation | null>(null);

  const coach = session.coach;

  useEffect(() => {
    if (!session.coach && session.report && !generating) {
      void handleRefreshCoach();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  const weakTurns = [...session.turns]
    .sort((a, b) => a.evaluation.score - b.evaluation.score)
    .filter((t, idx) => t.evaluation.score < 7 || idx < 2)
    .slice(0, 3);

  const handleRefreshCoach = async () => {
    setErrorMsg(null);
    setGenerating(true);
    try {
      const updated = await refreshCoachPlan(session);
      onSessionUpdate(updated);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate coaching plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleStartDrill = () => {
    setDrillActive(true);
    setDrillIndex(0);
    setDrillAnswer('');
    setDrillResult(null);
    setErrorMsg(null);
  };

  const handleSubmitDrillAnswer = async () => {
    const targetTurn = weakTurns[drillIndex];
    if (!targetTurn) return;
    if (drillAnswer.trim().length < 3) {
      setErrorMsg('Please enter an improved answer to evaluate.');
      return;
    }

    setErrorMsg(null);
    setDrillSubmitting(true);
    try {
      const evalRes = await evaluateUserAnswer({
        project: session.project,
        analysis: session.analysis,
        judgeRole: targetTurn.judgeRole,
        category: targetTurn.category,
        question: targetTurn.question,
        userAnswer: drillAnswer.trim(),
        language: session.language,
        allowFollowUp: false,
      });
      setDrillResult(evalRes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to evaluate practice answer.');
    } finally {
      setDrillSubmitting(false);
    }
  };

  const handleNextDrillQuestion = () => {
    if (drillIndex + 1 < weakTurns.length) {
      setDrillIndex((i) => i + 1);
      setDrillAnswer('');
      setDrillResult(null);
    } else {
      setDrillActive(false);
      setDrillResult(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1140px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold tracking-wider text-blue-400 uppercase">
            AI Improvement Coach
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {session.project.projectName} — Pitch Upgrade Plan
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Targeted rewrites, engineering upgrades, and weak-question drills calibrated from your simulation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {weakTurns.length > 0 && (
            <button
              type="button"
              onClick={handleStartDrill}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
            >
              <Target className="h-4 w-4" />
              <span>Practice Weak Questions Again</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRefreshCoach}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Refresh Coach Plan</span>
          </button>
          <button
            type="button"
            onClick={onBackToReport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Report</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Interactive Drill Mode */}
      {drillActive && weakTurns[drillIndex] && (
        <section className="mt-8 rounded-2xl border border-amber-500/40 bg-[#101A30] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <p className="text-xs font-semibold text-amber-400">
                Weak-Question Re-Practice · Question {drillIndex + 1} of {weakTurns.length}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">
                {JUDGE_PROFILES[weakTurns[drillIndex].judgeRole].title} · Original Score:{' '}
                <span className="font-mono font-semibold text-red-300 tabular-nums">
                  {weakTurns[drillIndex].evaluation.score}/10
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrillActive(false)}
              className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
            >
              Exit Practice Drill
            </button>
          </div>

          <h2 className="mt-5 font-display text-xl font-bold text-white">
            “{weakTurns[drillIndex].question}”
          </h2>

          <div className="mt-4 rounded-xl border border-white/10 bg-[#0B1324] p-4 text-xs text-slate-300">
            <span className="font-semibold text-slate-400">What was missing earlier: </span>
            {weakTurns[drillIndex].evaluation.whatWasMissing}
          </div>

          {!drillResult ? (
            <div className="mt-5">
              <textarea
                rows={4}
                value={drillAnswer}
                onChange={(e) => setDrillAnswer(e.target.value)}
                placeholder="Write a stronger, sharper answer addressing the missing details..."
                className="w-full rounded-xl border border-white/15 bg-[#0B1324] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmitDrillAnswer}
                  disabled={drillSubmitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
                >
                  {drillSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Scoring Improvement...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      <span>Evaluate Improved Answer</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-emerald-500/30 bg-[#0B1324] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-semibold text-white">Score Comparison</p>
                <div className="flex items-center gap-3 font-mono text-sm font-bold tabular-nums">
                  <span className="text-slate-400">
                    Before: {weakTurns[drillIndex].evaluation.score}/10
                  </span>
                  <span aria-hidden="true" className="text-slate-500">→</span>
                  <span
                    className={
                      drillResult.score > weakTurns[drillIndex].evaluation.score
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                    }
                  >
                    Now: {drillResult.score}/10
                  </span>
                </div>
              </div>
              <p className="mt-3 text-sm text-slate-200">{drillResult.judgeResponse}</p>
              <p className="mt-2 text-xs text-slate-400">
                <strong className="text-blue-300">Coaching note: </strong>
                {drillResult.howToImprove}
              </p>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextDrillQuestion}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <span>
                    {drillIndex + 1 < weakTurns.length
                      ? 'Next Weak Question'
                      : 'Finish Practice Drill'}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Coach Content */}
      {!coach ? (
        <div className="mt-10 rounded-xl border border-white/10 bg-[#101A30] p-10 text-center">
          <p className="text-sm text-slate-300">
            Coaching analysis has not been generated for this session yet.
          </p>
          <button
            type="button"
            onClick={handleRefreshCoach}
            disabled={generating}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 cursor-pointer"
          >
            {generating ? 'Generating...' : 'Generate Improvement Coach Plan'}
          </button>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {/* Weak Answer Identification & Rewrites */}
          <section>
            <h2 className="font-display text-xl font-bold text-white">
              Weak Answer Identification &amp; Stronger Sample Rewrites
            </h2>
            <div className="mt-4 space-y-4">
              {coach.weakAnswers.map((item, idx) => (
                <article
                  key={`${item.turnId}-${idx}`}
                  className="rounded-xl border border-white/10 bg-[#101A30] p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-400">
                      {JUDGE_PROFILES[item.judgeRole].title}
                    </span>
                    <span className="font-mono text-xs font-semibold text-red-400 tabular-nums">
                      Original Score: {item.originalScore} / 10
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-white">
                    {item.question}
                  </h3>
                  <p className="mt-2 text-xs text-slate-400">
                    <strong className="text-slate-300">Your original answer:</strong>{' '}
                    {item.originalAnswer}
                  </p>
                  <p className="mt-3 text-sm text-red-200">
                    <strong className="text-red-400">Why it lost points: </strong>
                    {item.diagnosis}
                  </p>
                  <div className="mt-4 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
                    <p className="text-xs font-semibold text-emerald-400">
                      Better Sample Answer
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
                      {item.betterSampleAnswer}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Strategic Improvement Pillars */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
              <div className="flex items-center gap-2 text-blue-400">
                <Code2 className="h-5 w-5" />
                <h2 className="font-display text-base font-bold text-white">
                  Technical Improvements
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                {coach.technicalImprovements.map((tip) => (
                  <li key={tip}>• {tip}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
              <div className="flex items-center gap-2 text-amber-400">
                <Briefcase className="h-5 w-5" />
                <h2 className="font-display text-base font-bold text-white">
                  Business Strategy Upgrades
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                {coach.businessStrategySuggestions.map((tip) => (
                  <li key={tip}>• {tip}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
              <div className="flex items-center gap-2 text-emerald-400">
                <Presentation className="h-5 w-5" />
                <h2 className="font-display text-base font-bold text-white">
                  Presentation &amp; Pitch Delivery
                </h2>
              </div>
              <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
                {coach.presentationImprovements.map((tip) => (
                  <li key={tip}>• {tip}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Possible Additional Questions & Personalized Checklist */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Possible Additional Judge Questions
              </h2>
              <div className="mt-4 space-y-4">
                {coach.possibleAdditionalQuestions.map((q, i) => (
                  <div key={i} className="rounded-xl border border-white/10 bg-[#0B1324] p-4">
                    <p className="text-xs font-semibold text-blue-400">
                      {JUDGE_PROFILES[q.judgeRole].title}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-white">{q.question}</p>
                    <p className="mt-1.5 text-xs text-slate-400">{q.whyJudgesAskThis}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Personalized Preparation Checklist
              </h2>
              <ul className="mt-4 space-y-3">
                {coach.personalizedChecklist.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-slate-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
