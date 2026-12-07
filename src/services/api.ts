import type {
  AnswerEvaluation,
  GeneratedQuestion,
  JudgeRole,
  Language,
  ProjectAnalysis,
  ProjectSubmission,
  SimulationMode,
  SimulationSession,
} from '../types.ts';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data;
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  geminiConfigured: boolean;
  storage: string;
}> {
  return requestJson('/api/health');
}

export async function analyzeProject(payload: {
  project: ProjectSubmission;
  language: Language;
  documentText?: string;
  documentBase64?: string;
  documentMimeType?: string;
}): Promise<ProjectAnalysis> {
  const res = await requestJson<{ analysis: ProjectAnalysis }>('/api/analyze-project', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.analysis;
}

export async function generateNextQuestion(payload: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  judgeRole: JudgeRole;
  mode: SimulationMode;
  language: Language;
  askedQuestions: Array<{ judgeRole: JudgeRole; question: string; userAnswer: string; score: number }>;
  questionNumber: number;
  totalQuestions: number;
}): Promise<GeneratedQuestion> {
  const res = await requestJson<{ question: GeneratedQuestion }>('/api/simulation/question', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.question;
}

export async function evaluateUserAnswer(payload: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  judgeRole: JudgeRole;
  category: string;
  question: string;
  userAnswer: string;
  language: Language;
  allowFollowUp: boolean;
}): Promise<AnswerEvaluation> {
  const res = await requestJson<{ evaluation: AnswerEvaluation }>('/api/simulation/evaluate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.evaluation;
}

export async function finalizeSimulation(session: SimulationSession): Promise<SimulationSession> {
  const res = await requestJson<{ session: SimulationSession }>('/api/simulation/finalize', {
    method: 'POST',
    body: JSON.stringify({ session }),
  });
  return res.session;
}

export async function refreshCoachPlan(session: SimulationSession): Promise<SimulationSession> {
  const res = await requestJson<{ session: SimulationSession }>('/api/simulation/coach', {
    method: 'POST',
    body: JSON.stringify({ session }),
  });
  return res.session;
}

export async function fetchSimulations(): Promise<SimulationSession[]> {
  const res = await requestJson<{ simulations: SimulationSession[] }>('/api/simulations');
  return res.simulations;
}

export async function saveSimulationSession(session: SimulationSession): Promise<SimulationSession> {
  const res = await requestJson<{ simulation: SimulationSession }>('/api/simulations', {
    method: 'POST',
    body: JSON.stringify({ session }),
  });
  return res.simulation;
}

export async function deleteSimulationSession(id: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(`/api/simulations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
