import { useState } from 'react';
import { ArrowRight, Code2, Briefcase, Globe2, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { HERO_PANEL_IMAGE, JUDGE_PROFILES } from '../constants/judges.ts';
import type { Language } from '../types.ts';
import { LanguageSelector } from './LanguageSelector.tsx';
import type { AppRoute } from './Navbar.tsx';

interface HomeViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: AppRoute) => void;
}

export function HomeView({ language, onLanguageChange, onNavigate }: HomeViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});

  const judges = [JUDGE_PROFILES.technical, JUDGE_PROFILES.business, JUDGE_PROFILES.impact];

  const scrollToFeatures = () => {
    const el = document.getElementById('how-it-works');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="pb-20">
      {/* Hero Section */}
      <section className="border-b border-white/10 bg-[#070D19]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                Face the Judges Before the Real Judges
              </p>

              <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1] [text-wrap:balance]">
                Are You Ready to Face the Judges?
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Practice your hackathon pitch with AI-powered judges. Answer tough questions,
                improve your project and become presentation-ready.
              </p>

              <div className="mt-7">
                <LanguageSelector value={language} onChange={onLanguageChange} />
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('submit')}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <span>Start Judging Simulation</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={scrollToFeatures}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10 whitespace-nowrap cursor-pointer"
                >
                  Explore Features
                </button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-400">
                <span>English · Hindi · Hinglish</span>
                <span aria-hidden="true">·</span>
                <span>Solo &amp; Live Panel Modes</span>
                <span aria-hidden="true">·</span>
                <span>100-Point Readiness Report &amp; PDF Export</span>
              </div>
            </div>

            {/* Right Visual */}
            <div className="lg:col-span-6">
              <div className="relative h-72 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#101A30] sm:h-96 lg:h-full lg:min-h-[420px]">
                {!heroImgError ? (
                  <img
                    src={HERO_PANEL_IMAGE}
                    alt="Modern hackathon auditorium stage with judging panel seating"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0E1A33] to-[#070D19] p-8 text-center">
                    <ShieldCheck className="h-12 w-12 text-amber-400" />
                    <p className="mt-4 font-display text-lg font-semibold text-white">
                      Three-Judge Hackathon Evaluation Arena
                    </p>
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#070D19]/90 via-[#070D19]/25 to-transparent"
                />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <p className="text-xs font-medium text-amber-300">
                    Simulated Q&amp;A Defense
                  </p>
                  <p className="mt-1 text-sm text-slate-200">
                    Dynamic follow-up questioning grounded in your stack, market strategy, and social impact.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three AI Judge Profile Cards */}
      <section className="mx-auto max-w-[1280px] px-4 pt-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-blue-400 uppercase">
            Meet Your Evaluation Panel
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
            Three Independent AI Judges, One Complete Stress Test
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
            Each judge inspects your submission through a specialized rubric and challenges weak assumptions before demo day.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
          {judges.map((judge) => {
            const RoleIcon =
              judge.role === 'technical'
                ? Code2
                : judge.role === 'business'
                ? Briefcase
                : Globe2;

            return (
              <article
                key={judge.role}
                className="flex flex-col rounded-xl border border-white/10 bg-[#101A30] p-6 transition-colors hover:border-white/20"
              >
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#070D19]">
                    {!avatarErrors[judge.role] ? (
                      <img
                        src={judge.avatar}
                        alt={`${judge.title} — ${judge.name}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setAvatarErrors((prev) => ({ ...prev, [judge.role]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <RoleIcon className="h-7 w-7 text-amber-400" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-amber-400">{judge.badgeText}</p>
                    <h3 className="mt-0.5 font-display text-lg font-bold text-white truncate">
                      {judge.title}
                    </h3>
                    <p className="text-xs text-slate-400">{judge.name}</p>
                  </div>
                </div>

                <p className="mt-4 text-sm font-medium text-white">{judge.subtitle}</p>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{judge.personality}</p>

                <div className="mt-5 border-t border-white/10 pt-4">
                  <p className="text-xs font-semibold text-slate-400">Evaluation Focus</p>
                  <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
                    {judge.evaluationAreas.map((area) => (
                      <li key={area} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-400" />
                        <span>{area}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-[1280px] px-4 pt-20 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-[#0B1324] p-8 sm:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                How Judge Simulator AI Works
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Four Structured Steps From Rough Pitch to Demo-Day Confidence
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="inline-flex items-center gap-2 self-start rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 whitespace-nowrap cursor-pointer"
            >
              Submit Your Project
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: '01.',
                title: 'Submit & Analyze Project',
                desc: 'Enter your problem, tech stack, features, and optional pitch document. Gemini maps your project profile and flags missing details.',
              },
              {
                num: '02.',
                title: 'Choose Solo or Panel Mode',
                desc: 'Face Technical, Business, and Impact judges sequentially one at a time, or defend in a combined live panel interview.',
              },
              {
                num: '03.',
                title: 'Answer & Get Scored Live',
                desc: 'Type or dictate answers in English, Hindi, or Hinglish. Receive strict 0–10 scoring, critique, stronger examples, and follow-ups.',
              },
              {
                num: '04.',
                title: 'Review Report & Coach',
                desc: 'Unlock your 100-point Pitch Readiness Report, export a formatted PDF, and drill weak answers with the Improvement Coach.',
              },
            ].map((step) => (
              <div key={step.num} className="border-t border-white/10 pt-5">
                <span className="font-mono text-sm font-semibold text-amber-400 tabular-nums">
                  {step.num}
                </span>
                <h3 className="mt-2 font-display text-base font-bold text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
