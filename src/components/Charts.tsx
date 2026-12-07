import type { SimulationSession } from '../types.ts';

interface CircularReadinessGaugeProps {
  score: number;
  category: string;
  size?: number;
}

export function CircularReadinessGauge({ score, category, size = 200 }: CircularReadinessGaugeProps) {
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const ringColor =
    clamped >= 75 ? '#10B981' : clamped >= 60 ? '#3B82F6' : clamped >= 40 ? '#F59E0B' : '#EF4444';

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
          <span className="font-mono text-4xl font-bold tracking-tight text-white tabular-nums">
            {clamped}
          </span>
          <span className="text-xs font-medium text-slate-400 tabular-nums">out of 100</span>
        </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-sm font-semibold text-white">{category}</p>
      </div>
    </div>
  );
}

interface PerformanceTrendChartProps {
  simulations: SimulationSession[];
}

export function PerformanceTrendChart({ simulations }: PerformanceTrendChartProps) {
  const completed = [...simulations]
    .filter((s) => s.status === 'completed' && s.report)
    .sort((a, b) => new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime())
    .slice(-8);

  if (completed.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0B1324]/60 px-6 text-center">
        <p className="text-sm text-slate-400">
          Complete your first judging simulation to visualize pitch readiness score progression here.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 220;
  const padLeft = 40;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const barWidth = Math.min(44, Math.max(18, Math.floor(plotW / Math.max(completed.length, 1) - 18)));
  const stepX = plotW / completed.length;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[420px]" role="img" aria-label="Pitch readiness score trend chart">
        {/* Horizontal gridlines */}
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = padTop + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Bars & trend line */}
        {completed.map((sim, idx) => {
          const score = sim.report?.overallScore ?? 0;
          const barH = (score / 100) * plotH;
          const centerX = padLeft + stepX * idx + stepX / 2;
          const x = centerX - barWidth / 2;
          const y = padTop + plotH - barH;
          const barColor = score >= 75 ? '#10B981' : score >= 60 ? '#3B82F6' : '#F59E0B';
          const shortName =
            sim.project.projectName.length > 12
              ? `${sim.project.projectName.slice(0, 11)}…`
              : sim.project.projectName;

          return (
            <g key={sim.id}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={Math.max(2, barH)}
                rx="4"
                fill={barColor}
                fillOpacity="0.85"
              />
              <text
                x={centerX}
                y={y - 6}
                textAnchor="middle"
                className="fill-white text-[11px] font-mono font-semibold tabular-nums"
              >
                {score}
              </text>
              <text
                x={centerX}
                y={height - 16}
                textAnchor="middle"
                className="fill-slate-400 text-[10px]"
              >
                {shortName}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

interface PillarBreakdownBarsProps {
  technicalScore: number;
  businessScore: number;
  impactScore: number;
  communicationScore: number;
}

export function PillarBreakdownBars({
  technicalScore,
  businessScore,
  impactScore,
  communicationScore,
}: PillarBreakdownBarsProps) {
  const pillars = [
    { label: 'Technical Evaluation', score: technicalScore, max: 35, color: 'bg-blue-500' },
    { label: 'Business Evaluation', score: businessScore, max: 30, color: 'bg-amber-500' },
    { label: 'Impact Evaluation', score: impactScore, max: 25, color: 'bg-emerald-500' },
    { label: 'Communication & Clarity', score: communicationScore, max: 10, color: 'bg-sky-400' },
  ];

  return (
    <div className="space-y-4">
      {pillars.map((p) => {
        const pct = Math.min(100, Math.round((p.score / p.max) * 100));
        return (
          <div key={p.label} className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-200">{p.label}</span>
              <span className="font-mono text-xs font-semibold text-white tabular-nums">
                {p.score} / {p.max}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full ${p.color}`}
                style={{ width: `${pct}%`, transition: 'width 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
