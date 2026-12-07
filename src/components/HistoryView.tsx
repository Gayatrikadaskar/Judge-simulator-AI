import { useState } from 'react';
import {
  CheckSquare,
  FileText,
  Lightbulb,
  Play,
  Search,
  Square,
  Trash2,
} from 'lucide-react';
import type { SimulationSession } from '../types.ts';
import type { AppRoute } from './Navbar.tsx';

interface HistoryViewProps {
  simulations: SimulationSession[];
  loading: boolean;
  onOpenReport: (sim: SimulationSession) => void;
  onOpenCoach: (sim: SimulationSession) => void;
  onResumeSimulation: (sim: SimulationSession) => void;
  onDeleteSimulation: (id: string) => Promise<void>;
  onNavigate: (route: AppRoute) => void;
}

export function HistoryView({
  simulations,
  loading,
  onOpenReport,
  onOpenCoach,
  onResumeSimulation,
  onDeleteSimulation,
  onNavigate,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'in_progress'>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = simulations.filter((sim) => {
    const matchesSearch = sim.project.projectName
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ? true : sim.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const comparedSessions = simulations.filter(
    (s) => compareIds.includes(s.id) && s.status === 'completed' && s.report
  );

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteSimulation(id);
      setCompareIds((prev) => prev.filter((item) => item !== id));
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
            Simulation Archive
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Previous Reports &amp; Attempt Comparison
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Reopen past evaluations, compare scores across attempts, or remove old drafts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search projects..."
              className="rounded-lg border border-white/15 bg-[#0B1324] py-2 pr-3 pl-9 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-lg border border-white/10 bg-[#0B1324] p-1">
            {([
              ['all', 'All'],
              ['completed', 'Completed'],
              ['in_progress', 'In Progress'],
            ] as const).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  statusFilter === val
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compare Attempts Matrix */}
      {comparedSessions.length >= 2 && (
        <section className="mt-8 rounded-2xl border border-blue-500/30 bg-[#101A30] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Attempt Comparison ({comparedSessions.length} selected)
              </h2>
              <p className="text-xs text-slate-400">
                Side-by-side comparison of readiness scores across selected completed simulations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
            >
              Clear Selection
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2.5 pr-4">Project · Date</th>
                  <th className="px-4 py-2.5 text-right">Overall (/100)</th>
                  <th className="px-4 py-2.5 text-right">Technical (/35)</th>
                  <th className="px-4 py-2.5 text-right">Business (/30)</th>
                  <th className="px-4 py-2.5 text-right">Impact (/25)</th>
                  <th className="px-4 py-2.5 text-right">Comm (/10)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 font-mono tabular-nums">
                {comparedSessions.map((sim) => (
                  <tr key={sim.id}>
                    <td className="py-3 pr-4 font-sans">
                      <p className="font-semibold text-white">{sim.project.projectName}</p>
                      <p className="text-xs text-slate-400">
                        {new Date(sim.updatedAt).toLocaleDateString()} · {sim.mode}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-amber-400">
                      {sim.report?.overallScore}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200">
                      {sim.report?.technicalScore}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200">
                      {sim.report?.businessScore}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200">
                      {sim.report?.impactScore}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-200">
                      {sim.report?.communicationScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* History List */}
      <div className="mt-8 space-y-4">
        {loading ? (
          <div className="rounded-xl border border-white/10 bg-[#101A30] p-10 text-center text-sm text-slate-400">
            Loading simulation history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#101A30] p-12 text-center">
            <p className="font-display text-base font-semibold text-white">
              No matching simulations found
            </p>
            <p className="mt-2 text-sm text-slate-400">
              Start a new judging simulation to build your preparation history.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="mt-5 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
            >
              Start Simulation
            </button>
          </div>
        ) : (
          filtered.map((sim) => {
            const isCompleted = sim.status === 'completed' && sim.report;
            const isSelected = compareIds.includes(sim.id);

            return (
              <article
                key={sim.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#101A30] p-5 lg:flex-row lg:items-center"
              >
                <div className="flex items-start gap-4">
                  {isCompleted && (
                    <button
                      type="button"
                      onClick={() => toggleCompare(sim.id)}
                      aria-label={`Select ${sim.project.projectName} for comparison`}
                      title="Compare attempts (select 2 or more)"
                      className="mt-1 text-slate-400 hover:text-amber-400 cursor-pointer"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-5 w-5 text-amber-400" />
                      ) : (
                        <Square className="h-5 w-5" />
                      )}
                    </button>
                  )}

                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className={isCompleted ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                        {isCompleted ? 'Completed' : 'In Progress'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{sim.mode === 'panel' ? 'Panel Interview' : 'One Judge at a Time'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{sim.language}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(sim.updatedAt).toLocaleString()}</span>
                    </div>

                    <h2 className="mt-1 font-display text-lg font-bold text-white">
                      {sim.project.projectName}
                    </h2>

                    {isCompleted && sim.report ? (
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-300 font-mono tabular-nums">
                        <span className="font-semibold text-amber-400">
                          Overall: {sim.report.overallScore}/100 ({sim.report.readinessCategory})
                        </span>
                        <span>Tech: {sim.report.technicalScore}/35</span>
                        <span>Biz: {sim.report.businessScore}/30</span>
                        <span>Impact: {sim.report.impactScore}/25</span>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">
                        {sim.turns.length} of {sim.totalPlannedQuestions} questions answered
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isCompleted ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenReport(sim)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Open Report
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenCoach(sim)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10 whitespace-nowrap cursor-pointer"
                      >
                        <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
                        Coach
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onResumeSimulation(sim)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  )}

                  {confirmDeleteId === sim.id ? (
                    <div className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(sim.id)}
                        disabled={deletingId === sim.id}
                        className="font-semibold text-red-300 hover:text-white cursor-pointer"
                      >
                        {deletingId === sim.id ? 'Deleting...' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(sim.id)}
                      aria-label={`Delete ${sim.project.projectName}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-2 text-xs text-slate-400 hover:border-red-500/40 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
