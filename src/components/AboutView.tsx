import { ArrowRight, Code2, Briefcase, Globe2, Languages, ShieldCheck } from 'lucide-react';
import type { AppRoute } from './Navbar.tsx';

interface AboutViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function AboutView({ onNavigate }: AboutViewProps) {
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-8">
        <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
          About Judge Simulator AI
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Face the Judges Before the Real Judges
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          Judge Simulator AI is built to help student builders and hackathon teams uncover technical
          blind spots, sharpen business viability, and defend real-world impact before stepping onto
          the demo stage.
        </p>
      </div>

      {/* Rubric Breakdown */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-white">
          100-Point Pitch Readiness Rubric
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Every answer you submit is scored out of 10 across relevance, clarity, technical accuracy,
          completeness, practical understanding, and confidence. Your final Pitch Readiness Score is
          computed deterministically from those verified evaluations:
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Technical Evaluation', weight: '35 pts', icon: Code2, desc: 'Stack justification, architecture, scalability, failover, security.' },
            { label: 'Business Evaluation', weight: '30 pts', icon: Briefcase, desc: 'Audience fit, moat, pricing, acquisition, sustainability.' },
            { label: 'Impact Evaluation', weight: '25 pts', icon: Globe2, desc: 'Problem urgency, accessibility, offline resilience, measurable outcomes.' },
            { label: 'Communication & Clarity', weight: '10 pts', icon: Languages, desc: 'Structured thinking, conciseness, and decisive ownership.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="rounded-xl border border-white/10 bg-[#101A30] p-5">
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-blue-400" />
                  <span className="font-mono text-sm font-bold text-amber-400 tabular-nums">
                    {item.weight}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-base font-bold text-white">{item.label}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Language & Transparency */}
      <section className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <h3 className="font-display text-lg font-bold text-white">
            Fair Multilingual Evaluation
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Practice in English, Hindi, or Hinglish. Judges converse naturally in your selected
            language and evaluate ideas solely on clarity of reasoning, engineering depth, and
            real-world execution — never penalizing accent, script, or language choice.
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#101A30] p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h3 className="font-display text-lg font-bold text-white">
              Practice Score &amp; Persistence
            </h3>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            All readiness scores are practice benchmarks designed to guide preparation and are not
            official hackathon judging results. Simulations and reports are saved on the application
            server so you can revisit, compare attempts, and download PDF summaries anytime.
          </p>
        </div>
      </section>

      <div className="mt-10">
        <button
          type="button"
          onClick={() => onNavigate('submit')}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
        >
          <span>Start Your Practice Simulation</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
