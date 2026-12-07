import { ArrowRight, BarChart3, CheckCircle, Clock, FileText, Play, Plus } from 'lucide-react';
import type { SimulationSession } from '../types.ts';
import { PerformanceTrendChart } from './Charts.tsx';
import type { AppRoute } from './Navbar.tsx';

interface DashboardViewProps {
  simulations: SimulationSession[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
  onOpenReport: (sim: SimulationSession) => void;
  onResumeSimulation: (sim: SimulationSession) => void;
  onPracticeAgain: (sim: SimulationSession) => void;
}

export function DashboardView({
  simulations,
  loading,
  onNavigate,
  onOpenReport,
  onResumeSimulation,
  onPracticeAgain,
}: DashboardViewProps) {
  const totalSimulations = simulations.length;
  const completedList = simulations.filter((s) => s.status === 'completed' && s.report);
  const completedSimulations = completedList.length;

  const averagePitchScore =
    completedSimulations > 0
      ? Math.round(
          completedList.reduce((sum, s) => sum + (s.report?.overallScore ?? 0), 0) /
            completedSimulations
        )
      : null;

  const latestCompleted = completedList[0] ?? null;
  const latestPitchScore = latestCompleted?.report?.overallScore ?? null;

  const stats = [
    {
      label: 'Total Simulations',
      value: String(totalSimulations),
      subtext: 'All saved sessions',
    },
    {
      label: 'Completed Simulations',
      value: String(completedSimulations),
      subtext: 'With full readiness report',
    },
    {
      label: 'Average Pitch Score',
      value: averagePitchScore !== null ? `${averagePitchScore} / 100` : '—',
      subtext: completedSimulations > 0 ? 'Across completed runs' : 'No completed runs yet',
    },
    {
      label: 'Latest Pitch Readiness Score',
      value: latestPitchScore !== null ? `${latestPitchScore} / 100` : '—',
      subtext: latestCompleted ? latestCompleted.project.projectName : 'Complete a simulation',
    },
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Preparation Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Live performance metrics calculated directly from your saved judging simulations.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('submit')}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Start New Simulation</span>
        </button>
      </div>

      {/* KPI Grid */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/10 bg-[#101A30] p-5"
          >
            <p className="text-xs font-medium text-slate-400">{stat.label}</p>
            <p className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
              {loading ? '...' : stat.value}
            </p>
            <p className="mt-1.5 truncate text-xs text-slate-400">{stat.subtext}</p>
          </div>
        ))}
      </div>

      {/* Performance Overview Chart */}
      <section className="mt-8 rounded-xl border border-white/10 bg-[#101A30] p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Performance Overview</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Pitch readiness scores across your recent completed simulations (max 100 points)
            </p>
          </div>
          <BarChart3 className="h-5 w-5 text-blue-400" />
        </div>
        <div className="mt-6">
          <PerformanceTrendChart simulations={simulations} />
        </div>
      </section>

      {/* Recent Project Evaluations */}
      <section className="mt-8 rounded-xl border border-white/10 bg-[#101A30]">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Recent Project Evaluations</h2>
            <p className="text-xs text-slate-400">
              Open completed readiness reports or resume active Q&amp;A sessions
            </p>
          </div>
          {simulations.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading saved evaluations...</div>
        ) : simulations.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-white">
              No Simulations Recorded Yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
              Submit your hackathon project to get an AI analysis and defend your idea in front of the three judges.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 cursor-pointer"
            >
              Start Your First Simulation
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs font-medium text-slate-400">
                  <th className="px-6 py-3">Project</th>
                  <th className="px-4 py-3">Mode · Language</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Readiness Score</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {simulations.slice(0, 6).map((sim) => {
                  const isDone = sim.status === 'completed' && sim.report;
                  return (
                    <tr key={sim.id} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-white">{sim.project.projectName}</p>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {new Date(sim.updatedAt).toLocaleDateString()} · {sim.turns.length} questions answered
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-slate-300">
                        {sim.mode === 'panel' ? 'Panel Interview' : 'One Judge at a Time'} ·{' '}
                        <span className="capitalize">{sim.language}</span>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        {isDone ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                            <CheckCircle className="h-3.5 w-3.5" />
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
                            <Clock className="h-3.5 w-3.5" />
                            In Progress
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right font-mono font-semibold text-white tabular-nums">
                        {isDone ? `${sim.report?.overallScore} / 100` : '—'}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isDone ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenReport(sim)}
                                className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Open Report
                              </button>
                              <button
                                type="button"
                                onClick={() => onPracticeAgain(sim)}
                                className="inline-flex items-center gap-1.5 rounded-md bg-blue-600/20 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-600/30 whitespace-nowrap cursor-pointer"
                              >
                                Practice Again
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onResumeSimulation(sim)}
                              className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5" />
                              Resume
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
