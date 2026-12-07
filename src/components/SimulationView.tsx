import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { JUDGE_PROFILES } from '../constants/judges.ts';
import {
  evaluateUserAnswer,
  finalizeSimulation,
  generateNextQuestion,
  saveSimulationSession,
} from '../services/api.ts';
import type {
  AnswerEvaluation,
  GeneratedQuestion,
  JudgeRole,
  Language,
  QATurn,
  SimulationSession,
} from '../types.ts';
import { LanguageSelector } from './LanguageSelector.tsx';

interface SimulationViewProps {
  session: SimulationSession;
  onSessionUpdate: (session: SimulationSession) => void;
  onCompleted: (completedSession: SimulationSession) => void;
  onRestartRequested: () => void;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

function getTargetRoleForSlot(session: SimulationSession, turnIndex: number): JudgeRole {
  const order: JudgeRole[] = ['technical', 'business', 'impact'];
  if (session.mode === 'panel') {
    return order[turnIndex % 3];
  }
  const perJudge = session.questionsPerJudge || 2;
  const judgeIdx = Math.min(2, Math.floor(turnIndex / perJudge));
  return order[judgeIdx];
}

export function SimulationView({
  session,
  onSessionUpdate,
  onCompleted,
  onRestartRequested,
}: SimulationViewProps) {
  const [currentQuestion, setCurrentQuestion] = useState<GeneratedQuestion | null>(null);
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [latestEvaluation, setLatestEvaluation] = useState<AnswerEvaluation | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmRestart, setConfirmRestart] = useState(false);

  // Voice input state
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  const [pendingFollowUp, setPendingFollowUp] = useState<{
    judgeRole: JudgeRole;
    category: string;
    question: string;
    parentTurnId: string;
  } | null>(null);

  const answeredCount = session.turns.length;
  const totalPlanned = session.totalPlannedQuestions;
  const allBaseQuestionsDone = answeredCount >= totalPlanned && !pendingFollowUp;

  const loadQuestionForSession = async (targetSession: SimulationSession) => {
    setErrorMsg(null);
    setLatestEvaluation(null);
    setAnswerText('');
    setLoadingQuestion(true);
    try {
      const nextIdx = targetSession.turns.length;
      const role = getTargetRoleForSlot(targetSession, nextIdx);
      const q = await generateNextQuestion({
        project: targetSession.project,
        analysis: targetSession.analysis,
        judgeRole: role,
        mode: targetSession.mode,
        language: targetSession.language,
        askedQuestions: targetSession.turns.map((t) => ({
          judgeRole: t.judgeRole,
          question: t.question,
          userAnswer: t.userAnswer,
          score: t.evaluation.score,
        })),
        questionNumber: nextIdx + 1,
        totalQuestions: targetSession.totalPlannedQuestions,
      });
      setCurrentQuestion(q);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate next question.');
    } finally {
      setLoadingQuestion(false);
    }
  };

  useEffect(() => {
    if (session.turns.length < session.totalPlannedQuestions && !currentQuestion && !latestEvaluation) {
      void loadQuestionForSession(session);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    if (!speechSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
      return;
    }

    const SpeechCtor = (
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    ) as new () => SpeechRecognitionInstance;

    const recognition = new SpeechCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = session.language === 'hindi' ? 'hi-IN' : 'en-IN';

    recognition.onresult = (event) => {
      let finalChunk = '';
      let interimChunk = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalChunk += res[0].transcript + ' ';
        } else {
          interimChunk += res[0].transcript;
        }
      }
      if (finalChunk) {
        setAnswerText((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
      }
      setInterimTranscript(interimChunk);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setInterimTranscript('');
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimTranscript('');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleLanguageSwitch = async (newLang: Language) => {
    const updated = { ...session, language: newLang };
    onSessionUpdate(updated);
    try {
      await saveSimulationSession(updated);
    } catch {
      // Non-blocking background sync
    }
  };

  const handleSubmitAnswer = async () => {
    if (!currentQuestion) return;
    const trimmed = answerText.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Please write or dictate a complete answer before submitting.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setInterimTranscript('');
    }

    setErrorMsg(null);
    setSubmittingAnswer(true);

    try {
      // Allow max 1 follow-up per base question so rounds progress cleanly
      const allowFollowUp = !currentQuestion.isFollowUp && session.turns.length < session.totalPlannedQuestions;

      const evaluation = await evaluateUserAnswer({
        project: session.project,
        analysis: session.analysis,
        judgeRole: currentQuestion.judgeRole,
        category: currentQuestion.category,
        question: currentQuestion.question,
        userAnswer: trimmed,
        language: session.language,
        allowFollowUp,
      });

      const turnId = `turn_${Date.now()}`;
      const newTurn: QATurn = {
        id: turnId,
        questionNumber: session.turns.length + 1,
        judgeRole: currentQuestion.judgeRole,
        category: currentQuestion.category,
        question: currentQuestion.question,
        isFollowUp: currentQuestion.isFollowUp,
        userAnswer: trimmed,
        evaluation,
        answeredAt: new Date().toISOString(),
      };

      const updatedSession: SimulationSession = {
        ...session,
        turns: [...session.turns, newTurn],
        updatedAt: new Date().toISOString(),
      };

      await saveSimulationSession(updatedSession);
      onSessionUpdate(updatedSession);
      setLatestEvaluation(evaluation);

      if (evaluation.shouldFollowUp && evaluation.followUpQuestion) {
        setPendingFollowUp({
          judgeRole: currentQuestion.judgeRole,
          category: `${currentQuestion.category} (Follow-up)`,
          question: evaluation.followUpQuestion,
          parentTurnId: turnId,
        });
      } else {
        setPendingFollowUp(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to evaluate your answer.');
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNextQuestion = async () => {
    if (pendingFollowUp) {
      setCurrentQuestion({
        judgeRole: pendingFollowUp.judgeRole,
        category: pendingFollowUp.category,
        question: pendingFollowUp.question,
        rationale: 'Contextual follow-up based on your previous answer.',
        isFollowUp: true,
      });
      setPendingFollowUp(null);
      setLatestEvaluation(null);
      setAnswerText('');
      return;
    }

    if (session.turns.length >= session.totalPlannedQuestions) {
      await handleFinalizeReport();
      return;
    }

    await loadQuestionForSession(session);
  };

  const handleFinalizeReport = async () => {
    if (session.turns.length === 0) {
      setErrorMsg('Answer at least one question before generating your readiness report.');
      return;
    }
    setErrorMsg(null);
    setFinalizing(true);
    try {
      const completed = await finalizeSimulation(session);
      onCompleted(completed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to finalize readiness report.');
    } finally {
      setFinalizing(false);
    }
  };

  const activeRole: JudgeRole =
    currentQuestion?.judgeRole ?? getTargetRoleForSlot(session, session.turns.length);
  const judgeProfile = JUDGE_PROFILES[activeRole];

  const progressPct = Math.min(
    100,
    Math.round((session.turns.length / Math.max(1, session.totalPlannedQuestions)) * 100)
  );

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Simulation Control Bar */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#101A30] p-5 lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-semibold text-amber-400">
              {session.mode === 'panel' ? 'Panel Interview' : 'One Judge at a Time'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{session.project.projectName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {session.turns.length} / {session.totalPlannedQuestions} answered
            </span>
          </div>
          <div className="mt-2.5 h-2 w-64 max-w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-amber-500 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSelector value={session.language} onChange={handleLanguageSwitch} compact />

          {session.turns.length > 0 && (
            <button
              type="button"
              onClick={handleFinalizeReport}
              disabled={finalizing}
              className="rounded-lg border border-blue-500/40 bg-blue-600/20 px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-blue-600/30 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {finalizing ? 'Generating Report...' : 'Finish & Generate Report'}
            </button>
          )}

          {!confirmRestart ? (
            <button
              type="button"
              onClick={() => setConfirmRestart(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs">
              <span className="text-red-200">Restart?</span>
              <button
                type="button"
                onClick={onRestartRequested}
                className="font-semibold text-red-300 hover:text-white cursor-pointer"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Panel Strip (shows all 3 judges and highlights active speaker) */}
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(['technical', 'business', 'impact'] as JudgeRole[]).map((role) => {
          const j = JUDGE_PROFILES[role];
          const isSpeaking = role === activeRole;
          return (
            <div
              key={role}
              className={`flex items-center gap-3 rounded-xl border p-3.5 transition-colors ${
                isSpeaking
                  ? 'border-amber-400/70 bg-[#16223D]'
                  : 'border-white/10 bg-[#0B1324]/70 opacity-70'
              }`}
            >
              <img
                src={j.avatar}
                alt={j.title}
                referrerPolicy="no-referrer"
                className="h-11 w-11 shrink-0 rounded-lg object-cover border border-white/10"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-amber-400 truncate">
                  {isSpeaking ? 'Speaking Now' : j.badgeText}
                </p>
                <p className="font-display text-sm font-bold text-white truncate">{j.title}</p>
                <p className="text-xs text-slate-400 truncate">{j.name}</p>
              </div>
            </div>
          );
        })}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div className="flex-1">
            <p>{errorMsg}</p>
            {!currentQuestion && !loadingQuestion && (
              <button
                type="button"
                onClick={() => loadQuestionForSession(session)}
                className="mt-2 text-xs font-semibold text-amber-300 underline cursor-pointer"
              >
                Retry Generating Question
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Question & Answer Workspace */}
      {allBaseQuestionsDone && !latestEvaluation ? (
        <div className="mt-8 rounded-2xl border border-emerald-500/30 bg-[#101A30] p-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
          <h2 className="mt-3 font-display text-2xl font-bold text-white">
            All Judging Rounds Completed
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-300">
            You answered all {session.turns.length} questions across the Technical, Business, and
            Impact evaluations. Generate your complete Pitch Readiness Report and Coaching Plan now.
          </p>
          <button
            type="button"
            onClick={handleFinalizeReport}
            disabled={finalizing}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
          >
            {finalizing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Calculating Pitch Readiness Report...</span>
              </>
            ) : (
              <>
                <span>Generate Pitch Readiness Report</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Question Card */}
          <div className="rounded-2xl border border-white/10 bg-[#101A30] p-6 sm:p-8">
            {loadingQuestion ? (
              <div className="flex items-center gap-3 py-8 text-sm text-slate-300">
                <Loader2 className="h-5 w-5 animate-spin text-amber-400" />
                <span>{judgeProfile.title} is reviewing your project and preparing a question...</span>
              </div>
            ) : currentQuestion ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {judgeProfile.title} · {currentQuestion.category}
                  </span>
                  {currentQuestion.isFollowUp && (
                    <span className="font-semibold text-amber-400">Follow-Up Question</span>
                  )}
                </div>

                <h2 className="mt-3 font-display text-xl font-bold leading-snug text-white sm:text-2xl">
                  “{currentQuestion.question}”
                </h2>
              </>
            ) : null}

            {/* Answer Form (when not yet evaluated for this question) */}
            {currentQuestion && !latestEvaluation && !loadingQuestion && (
              <div className="mt-6 border-t border-white/10 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label htmlFor="answerInput" className="text-sm font-medium text-slate-200">
                    Your Response ({session.language})
                  </label>

                  {speechSupported ? (
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isListening
                          ? 'border-red-500/50 bg-red-500/20 text-red-200'
                          : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {isListening ? (
                        <>
                          <MicOff className="h-3.5 w-3.5" />
                          <span>Stop Voice Input</span>
                        </>
                      ) : (
                        <>
                          <Mic className="h-3.5 w-3.5 text-amber-400" />
                          <span>Voice Input (Mic)</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Voice input not supported in this browser; type your response below.
                    </span>
                  )}
                </div>

                {interimTranscript && (
                  <p className="mt-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                    Listening preview: {interimTranscript}
                  </p>
                )}

                <textarea
                  id="answerInput"
                  rows={5}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Type your defense clearly with concrete architecture, metrics, or trade-offs. You can edit voice-transcribed text before submitting."
                  className="mt-3 w-full rounded-xl border border-white/15 bg-[#0B1324] px-4 py-3 text-sm leading-relaxed text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />

                <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    {answerText.trim() ? answerText.trim().split(/\s+/).length : 0} words
                  </span>
                  <button
                    type="button"
                    onClick={handleSubmitAnswer}
                    disabled={submittingAnswer}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
                  >
                    {submittingAnswer ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Evaluating Answer...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        <span>Submit Answer</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Instant Answer Evaluation Card */}
          {latestEvaluation && (
            <div className="rounded-2xl border border-blue-500/30 bg-[#101A30] p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                <div>
                  <p className="text-xs font-semibold tracking-wider text-blue-400 uppercase">
                    Judge Evaluation &amp; Response
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-white">
                    “{latestEvaluation.judgeResponse}”
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B1324] px-5 py-3 text-center">
                  <p className="text-[11px] font-medium text-slate-400">Answer Score</p>
                  <p
                    className={`mt-0.5 font-mono text-2xl font-bold tabular-nums ${
                      latestEvaluation.score >= 7.5
                        ? 'text-emerald-400'
                        : latestEvaluation.score >= 5
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }`}
                  >
                    {latestEvaluation.score} / 10
                  </p>
                </div>
              </div>

              {/* 6-Dimension Rubric Micro-Grid */}
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  ['Relevance', latestEvaluation.rubricBreakdown.relevance],
                  ['Clarity', latestEvaluation.rubricBreakdown.clarity],
                  ['Accuracy', latestEvaluation.rubricBreakdown.technicalAccuracy],
                  ['Completeness', latestEvaluation.rubricBreakdown.completeness],
                  ['Practicality', latestEvaluation.rubricBreakdown.practicalUnderstanding],
                  ['Confidence', latestEvaluation.rubricBreakdown.confidence],
                ].map(([label, val]) => (
                  <div key={String(label)} className="rounded-lg border border-white/10 bg-[#0B1324] p-3">
                    <p className="text-[11px] text-slate-400">{label}</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-white tabular-nums">
                      {val} / 10
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <p className="text-xs font-semibold text-emerald-400">What Was Good</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {latestEvaluation.whatWasGood}
                  </p>
                </div>

                <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
                  <p className="text-xs font-semibold text-red-400">What Was Missing</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {latestEvaluation.whatWasMissing}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#0B1324] p-4">
                  <p className="text-xs font-semibold text-blue-400">How to Improve</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {latestEvaluation.howToImprove}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                  <p className="text-xs font-semibold text-amber-400">Example of a Stronger Answer</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {latestEvaluation.strongerAnswerExample}
                  </p>
                </div>
              </div>

              {pendingFollowUp && (
                <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <span>
                    {judgeProfile.title} noticed a gap and prepared a follow-up question for your next turn.
                  </span>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  disabled={finalizing}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
                >
                  {finalizing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Final Report...</span>
                    </>
                  ) : pendingFollowUp ? (
                    <>
                      <span>Answer Follow-Up Question</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : session.turns.length >= session.totalPlannedQuestions ? (
                    <>
                      <span>Generate Pitch Readiness Report</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <span>Next Question</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
