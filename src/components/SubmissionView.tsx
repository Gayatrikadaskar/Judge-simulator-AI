import { useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileUp,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  Users,
  UserCheck,
  X,
} from 'lucide-react';
import { SAMPLE_PROJECT } from '../constants/judges.ts';
import { analyzeProject } from '../services/api.ts';
import type {
  Language,
  ProjectAnalysis,
  ProjectSubmission,
  SimulationMode,
} from '../types.ts';
import { LanguageSelector } from './LanguageSelector.tsx';

interface SubmissionViewProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  initialProject?: ProjectSubmission | null;
  onStartSimulation: (config: {
    project: ProjectSubmission;
    analysis: ProjectAnalysis;
    mode: SimulationMode;
    language: Language;
    questionsPerJudge: number;
  }) => void;
}

const EMPTY_PROJECT: ProjectSubmission = {
  projectName: '',
  projectDescription: '',
  problemStatement: '',
  proposedSolution: '',
  targetAudience: '',
  technologyStack: '',
  keyFeatures: '',
  innovationUniqueness: '',
  businessModel: '',
  realWorldImpact: '',
  fullPitchText: '',
  uploadedFileName: undefined,
};

const REQUIRED_FIELDS: Array<{ key: keyof ProjectSubmission; label: string }> = [
  { key: 'projectName', label: 'Project Name' },
  { key: 'projectDescription', label: 'Project Description' },
  { key: 'problemStatement', label: 'Problem Statement' },
  { key: 'proposedSolution', label: 'Proposed Solution' },
  { key: 'targetAudience', label: 'Target Audience' },
  { key: 'technologyStack', label: 'Technology Stack' },
  { key: 'keyFeatures', label: 'Key Features' },
  { key: 'innovationUniqueness', label: 'Innovation and Uniqueness' },
  { key: 'realWorldImpact', label: 'Real-world Impact' },
];

export function SubmissionView({
  language,
  onLanguageChange,
  initialProject,
  onStartSimulation,
}: SubmissionViewProps) {
  const [project, setProject] = useState<ProjectSubmission>(initialProject ?? EMPTY_PROJECT);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ProjectAnalysis | null>(null);

  const [mode, setMode] = useState<SimulationMode>('single');
  const [questionsPerJudge, setQuestionsPerJudge] = useState<number>(2);

  const [docPayload, setDocPayload] = useState<{
    fileName: string;
    documentText?: string;
    documentBase64?: string;
    documentMimeType?: string;
  } | null>(null);

  const updateField = (key: keyof ProjectSubmission, value: string) => {
    setProject((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setApiError(null);

    if (file.size > 4.5 * 1024 * 1024) {
      setApiError('Uploaded document must be under 4.5 MB.');
      e.target.value = '';
      return;
    }

    const textExtensions = ['.txt', '.md', '.json', '.csv'];
    const lowerName = file.name.toLowerCase();
    const isText = textExtensions.some((ext) => lowerName.endsWith(ext));

    if (isText) {
      const text = await file.text();
      setDocPayload({ fileName: file.name, documentText: text });
      setProject((prev) => ({ ...prev, uploadedFileName: file.name }));
      return;
    }

    const allowedBinaryMimes = ['application/pdf', 'image/png', 'image/jpeg'];
    if (!allowedBinaryMimes.includes(file.type)) {
      setApiError('Supported files: .txt, .md, .json, .csv, .pdf, .png, or .jpg.');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setDocPayload({
        fileName: file.name,
        documentBase64: base64,
        documentMimeType: file.type,
      });
      setProject((prev) => ({ ...prev, uploadedFileName: file.name }));
    };
    reader.readAsDataURL(file);
  };

  const removeUploadedFile = () => {
    setDocPayload(null);
    setProject((prev) => ({ ...prev, uploadedFileName: undefined }));
  };

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    for (const { key, label } of REQUIRED_FIELDS) {
      const val = String(project[key] ?? '').trim();
      if (val.length < 3) {
        errors[key] = `Please enter ${label} (minimum 3 characters).`;
      }
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAnalyze = async () => {
    setApiError(null);
    if (!validate()) {
      setApiError('Please complete all highlighted required fields before analyzing.');
      return;
    }

    setAnalyzing(true);
    try {
      const result = await analyzeProject({
        project,
        language,
        documentText: docPayload?.documentText,
        documentBase64: docPayload?.documentBase64,
        documentMimeType: docPayload?.documentMimeType,
      });
      setAnalysis(result);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Failed to analyze project.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
            Project Submission &amp; Analysis
          </p>
          <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Submit Your Hackathon Project
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Provide your project details below. Gemini will extract your structured profile and spot blind spots before the judges question you.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSelector value={language} onChange={onLanguageChange} compact />
          <button
            type="button"
            onClick={() => {
              setProject(SAMPLE_PROJECT);
              setFieldErrors({});
              setAnalysis(null);
            }}
            className="rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap cursor-pointer"
          >
            Load Sample Project
          </button>
          <button
            type="button"
            onClick={() => {
              setProject(EMPTY_PROJECT);
              setDocPayload(null);
              setFieldErrors({});
              setAnalysis(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {apiError && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{apiError}</span>
        </div>
      )}

      {/* Submission Form */}
      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="md:col-span-2">
          <label htmlFor="projectName" className="block text-sm font-medium text-slate-200">
            Project Name <span className="text-amber-400">*</span>
          </label>
          <input
            id="projectName"
            type="text"
            value={project.projectName}
            onChange={(e) => updateField('projectName', e.target.value)}
            placeholder="e.g., GraminMed AI"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.projectName && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.projectName}</p>
          )}
        </div>

        <div className="md:col-span-2">
          <label htmlFor="projectDescription" className="block text-sm font-medium text-slate-200">
            Project Description <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="projectDescription"
            rows={3}
            value={project.projectDescription}
            onChange={(e) => updateField('projectDescription', e.target.value)}
            placeholder="Summarize what your project does and how users interact with it."
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.projectDescription && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.projectDescription}</p>
          )}
        </div>

        <div>
          <label htmlFor="problemStatement" className="block text-sm font-medium text-slate-200">
            Problem Statement <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="problemStatement"
            rows={3}
            value={project.problemStatement}
            onChange={(e) => updateField('problemStatement', e.target.value)}
            placeholder="What urgent problem exists today and why do current options fall short?"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.problemStatement && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.problemStatement}</p>
          )}
        </div>

        <div>
          <label htmlFor="proposedSolution" className="block text-sm font-medium text-slate-200">
            Proposed Solution <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="proposedSolution"
            rows={3}
            value={project.proposedSolution}
            onChange={(e) => updateField('proposedSolution', e.target.value)}
            placeholder="Explain your solution workflow and how it resolves the root problem."
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.proposedSolution && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.proposedSolution}</p>
          )}
        </div>

        <div>
          <label htmlFor="targetAudience" className="block text-sm font-medium text-slate-200">
            Target Audience <span className="text-amber-400">*</span>
          </label>
          <input
            id="targetAudience"
            type="text"
            value={project.targetAudience}
            onChange={(e) => updateField('targetAudience', e.target.value)}
            placeholder="Who are the exact primary users and buyers?"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.targetAudience && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.targetAudience}</p>
          )}
        </div>

        <div>
          <label htmlFor="technologyStack" className="block text-sm font-medium text-slate-200">
            Technology Stack <span className="text-amber-400">*</span>
          </label>
          <input
            id="technologyStack"
            type="text"
            value={project.technologyStack}
            onChange={(e) => updateField('technologyStack', e.target.value)}
            placeholder="e.g., React, Node.js, PostgreSQL, Gemini API, Docker"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.technologyStack && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.technologyStack}</p>
          )}
        </div>

        <div>
          <label htmlFor="keyFeatures" className="block text-sm font-medium text-slate-200">
            Key Features <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="keyFeatures"
            rows={3}
            value={project.keyFeatures}
            onChange={(e) => updateField('keyFeatures', e.target.value)}
            placeholder="List the core implemented capabilities of your build."
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.keyFeatures && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.keyFeatures}</p>
          )}
        </div>

        <div>
          <label htmlFor="innovationUniqueness" className="block text-sm font-medium text-slate-200">
            Innovation and Uniqueness <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="innovationUniqueness"
            rows={3}
            value={project.innovationUniqueness}
            onChange={(e) => updateField('innovationUniqueness', e.target.value)}
            placeholder="What makes your engineering or approach genuinely different?"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.innovationUniqueness && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.innovationUniqueness}</p>
          )}
        </div>

        <div>
          <label htmlFor="businessModel" className="block text-sm font-medium text-slate-200">
            Business Model <span className="text-xs text-slate-400">(Optional)</span>
          </label>
          <textarea
            id="businessModel"
            rows={3}
            value={project.businessModel || ''}
            onChange={(e) => updateField('businessModel', e.target.value)}
            placeholder="Pricing, revenue streams, or institutional licensing strategy."
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="realWorldImpact" className="block text-sm font-medium text-slate-200">
            Real-world Impact <span className="text-amber-400">*</span>
          </label>
          <textarea
            id="realWorldImpact"
            rows={3}
            value={project.realWorldImpact}
            onChange={(e) => updateField('realWorldImpact', e.target.value)}
            placeholder="Who benefits most and what measurable outcomes do you expect?"
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
          {fieldErrors.realWorldImpact && (
            <p className="mt-1 text-xs text-red-400">{fieldErrors.realWorldImpact}</p>
          )}
        </div>

        {/* Paste Full Pitch + Optional Document Upload */}
        <div className="md:col-span-2">
          <label htmlFor="fullPitchText" className="block text-sm font-medium text-slate-200">
            Paste Your Full Pitch Script <span className="text-xs text-slate-400">(Optional)</span>
          </label>
          <textarea
            id="fullPitchText"
            rows={4}
            value={project.fullPitchText || ''}
            onChange={(e) => updateField('fullPitchText', e.target.value)}
            placeholder="Paste your 2–3 minute spoken pitch script or README overview for deeper evaluation..."
            className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0B1324] px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="md:col-span-2">
          <span className="block text-sm font-medium text-slate-200">
            Supporting Document Upload <span className="text-xs text-slate-400">(Optional — PDF, TXT, MD, CSV, PNG/JPG)</span>
          </span>
          <div className="mt-1.5 flex flex-wrap items-center gap-4 rounded-xl border border-dashed border-white/15 bg-[#0B1324] p-4">
            <label className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer">
              <FileUp className="h-4 w-4 text-blue-400" />
              <span>Choose File</span>
              <input
                type="file"
                accept=".txt,.md,.json,.csv,.pdf,.png,.jpg,.jpeg"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {docPayload ? (
              <div className="flex items-center gap-2 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Attached: {docPayload.fileName}</span>
                <button
                  type="button"
                  onClick={removeUploadedFile}
                  aria-label="Remove uploaded file"
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-400">
                Attach a pitch deck PDF, architecture diagram image, or project README (max 4.5 MB).
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Analyze Button */}
      <div className="mt-8 flex items-center justify-end">
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Analyzing Project with Gemini AI...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Analyze My Project</span>
            </>
          )}
        </button>
      </div>

      {/* Structured AI Project Profile & Launch Controls */}
      {analysis && (
        <section className="mt-10 rounded-2xl border border-blue-500/30 bg-[#101A30] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
            <div>
              <p className="text-xs font-semibold tracking-wider text-blue-400 uppercase">
                AI Project Profile Ready
              </p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">
                {project.projectName} · {analysis.domainCategory}
              </h2>
            </div>
            <span className="text-xs font-medium text-emerald-400">
              Analysis Complete
            </span>
          </div>

          <div className="mt-6 space-y-6">
            <div>
              <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Executive Summary
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{analysis.summary}</p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B1324] p-4">
              <p className="text-xs font-semibold text-amber-400">Suggested Opening Pitch Hook</p>
              <p className="mt-1 text-sm italic text-slate-200">“{analysis.suggestedPitchHook}”</p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div>
                <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                  Detected Stack
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-200">
                  {analysis.detectedTechStack.map((t) => (
                    <li key={t} className="flex items-start gap-2">
                      <Layers className="mt-1 h-3.5 w-3.5 shrink-0 text-blue-400" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-emerald-400 uppercase">
                  Core Strengths
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-200">
                  {analysis.coreStrengths.map((s) => (
                    <li key={s}>• {s}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="text-xs font-semibold tracking-wider text-amber-400 uppercase">
                  Blind Spots Judges Will Probe
                </h3>
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-200">
                  {analysis.identifiedGaps.map((g) => (
                    <li key={g}>• {g}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Mode & Length Selector */}
            <div className="border-t border-white/10 pt-6">
              <h3 className="font-display text-base font-bold text-white">
                Configure Your Judging Simulation
              </h3>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setMode('single')}
                  className={`flex flex-col rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                    mode === 'single'
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B1324] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <UserCheck className="h-5 w-5 text-amber-400" />
                    <span className="font-display text-base font-bold text-white">
                      Mode 1: One Judge at a Time
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    Sequential rounds: Technical Judge → Business Judge → Impact Judge. Ideal for focused deep-dives.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('panel')}
                  className={`flex flex-col rounded-xl border p-5 text-left transition-colors cursor-pointer ${
                    mode === 'panel'
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B1324] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Users className="h-5 w-5 text-blue-400" />
                    <span className="font-display text-base font-bold text-white">
                      Mode 2: Panel Interview
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">
                    All three judges participate in one live panel, rotating dynamically and reacting to your previous answers.
                  </p>
                </button>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-medium text-slate-300">Questions per Judge:</span>
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#0B1324] p-1">
                    {[2, 3].map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setQuestionsPerJudge(count)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          questionsPerJudge === count
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {count} ({count * 3} total)
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onStartSimulation({
                      project,
                      analysis,
                      mode,
                      language,
                      questionsPerJudge,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  <span>Start Judging Simulation</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
