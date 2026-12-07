import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AboutView } from './components/AboutView.tsx';
import { CoachView } from './components/CoachView.tsx';
import { DashboardView } from './components/DashboardView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { HomeView } from './components/HomeView.tsx';
import { Navbar, type AppRoute } from './components/Navbar.tsx';
import { ReportView } from './components/ReportView.tsx';
import { SimulationView } from './components/SimulationView.tsx';
import { SubmissionView } from './components/SubmissionView.tsx';
import {
  checkApiHealth,
  deleteSimulationSession,
  fetchSimulations,
  saveSimulationSession,
} from './services/api.ts';
import type {
  Language,
  ProjectAnalysis,
  ProjectSubmission,
  SimulationMode,
  SimulationSession,
} from './types.ts';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [language, setLanguage] = useState<Language>('english');
  const [simulations, setSimulations] = useState<SimulationSession[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [geminiConfigured, setGeminiConfigured] = useState(true);

  const [activeSession, setActiveSession] = useState<SimulationSession | null>(null);
  const [prefillProject, setPrefillProject] = useState<ProjectSubmission | null>(null);

  const loadData = async () => {
    setLoadingHistory(true);
    try {
      const [health, sims] = await Promise.all([
        checkApiHealth().catch(() => ({ ok: true, geminiConfigured: true, storage: 'local-file-json' })),
        fetchSimulations(),
      ]);
      setGeminiConfigured(health.geminiConfigured);
      setSimulations(sims);
    } catch {
      // Keep empty list gracefully
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const upsertSimulationInState = (updated: SimulationSession) => {
    setSimulations((prev) => {
      const exists = prev.some((s) => s.id === updated.id);
      if (exists) {
        return prev
          .map((s) => (s.id === updated.id ? updated : s))
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      }
      return [updated, ...prev];
    });
  };

  const handleStartSimulation = async (config: {
    project: ProjectSubmission;
    analysis: ProjectAnalysis;
    mode: SimulationMode;
    language: Language;
    questionsPerJudge: number;
  }) => {
    const newSession: SimulationSession = {
      id: `sim_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'in_progress',
      mode: config.mode,
      language: config.language,
      questionsPerJudge: config.questionsPerJudge,
      totalPlannedQuestions: config.questionsPerJudge * 3,
      project: config.project,
      analysis: config.analysis,
      turns: [],
    };

    try {
      const saved = await saveSimulationSession(newSession);
      upsertSimulationInState(saved);
      setActiveSession(saved);
    } catch {
      upsertSimulationInState(newSession);
      setActiveSession(newSession);
    }
    setPrefillProject(null);
    setRoute('simulate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSessionUpdate = (updated: SimulationSession) => {
    setActiveSession(updated);
    upsertSimulationInState(updated);
  };

  const handleSimulationCompleted = (completed: SimulationSession) => {
    setActiveSession(completed);
    upsertSimulationInState(completed);
    setRoute('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReport = (sim: SimulationSession) => {
    setActiveSession(sim);
    setRoute('report');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCoach = (sim: SimulationSession) => {
    setActiveSession(sim);
    setRoute('coach');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResumeSimulation = (sim: SimulationSession) => {
    setActiveSession(sim);
    setRoute('simulate');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePracticeAgain = (sim: SimulationSession) => {
    setPrefillProject(sim.project);
    setLanguage(sim.language);
    setRoute('submit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSimulation = async (id: string) => {
    await deleteSimulationSession(id);
    setSimulations((prev) => prev.filter((s) => s.id !== id));
    if (activeSession?.id === id) {
      setActiveSession(null);
    }
  };

  const navigate = (nextRoute: AppRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasInProgress = Boolean(activeSession && activeSession.status === 'in_progress');

  return (
    <div className="flex min-h-screen flex-col bg-[#070D19] text-slate-100">
      <Navbar
        currentRoute={route}
        onNavigate={navigate}
        hasActiveSimulation={hasInProgress}
      />

      {!geminiConfigured && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-center text-xs text-amber-200">
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <span>
              Gemini API key is not set yet. Add <code className="font-mono">GEMINI_API_KEY</code> in Settings &gt; Secrets to run AI judging.
            </span>
          </span>
        </div>
      )}

      <main className="flex-1">
        {route === 'home' && (
          <HomeView
            language={language}
            onLanguageChange={setLanguage}
            onNavigate={navigate}
          />
        )}

        {route === 'dashboard' && (
          <DashboardView
            simulations={simulations}
            loading={loadingHistory}
            onNavigate={navigate}
            onOpenReport={handleOpenReport}
            onResumeSimulation={handleResumeSimulation}
            onPracticeAgain={handlePracticeAgain}
          />
        )}

        {route === 'submit' && (
          <SubmissionView
            language={language}
            onLanguageChange={setLanguage}
            initialProject={prefillProject}
            onStartSimulation={handleStartSimulation}
          />
        )}

        {route === 'simulate' && activeSession && (
          <SimulationView
            session={activeSession}
            onSessionUpdate={handleSessionUpdate}
            onCompleted={handleSimulationCompleted}
            onRestartRequested={() => {
              setPrefillProject(activeSession.project);
              setActiveSession(null);
              navigate('submit');
            }}
          />
        )}

        {route === 'simulate' && !activeSession && (
          <div className="mx-auto max-w-lg px-4 py-20 text-center">
            <p className="text-sm text-slate-300">No active simulation selected.</p>
            <button
              type="button"
              onClick={() => navigate('submit')}
              className="mt-4 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 cursor-pointer"
            >
              Start a New Simulation
            </button>
          </div>
        )}

        {route === 'report' && activeSession && (
          <ReportView
            session={activeSession}
            onSessionUpdate={handleSessionUpdate}
            onOpenCoach={() => navigate('coach')}
            onPracticeAgain={handlePracticeAgain}
            onNavigate={navigate}
          />
        )}

        {route === 'coach' && activeSession && (
          <CoachView
            session={activeSession}
            onSessionUpdate={handleSessionUpdate}
            onBackToReport={() => navigate('report')}
          />
        )}

        {route === 'history' && (
          <HistoryView
            simulations={simulations}
            loading={loadingHistory}
            onOpenReport={handleOpenReport}
            onOpenCoach={handleOpenCoach}
            onResumeSimulation={handleResumeSimulation}
            onDeleteSimulation={handleDeleteSimulation}
            onNavigate={navigate}
          />
        )}

        {route === 'about' && <AboutView onNavigate={navigate} />}
      </main>

      <footer className="border-t border-white/10 bg-[#070D19] py-6">
        <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
          <p>Judge Simulator AI · Practice Pitch Preparation Platform</p>
          <p>Practice scores help prepare for demo day and are not official hackathon results.</p>
        </div>
      </footer>
    </div>
  );
}
