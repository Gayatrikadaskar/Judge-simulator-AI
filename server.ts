import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {
  analyzeProjectWithGemini,
  evaluateAnswerWithGemini,
  generateCoachPlanWithGemini,
  generateFinalReportWithGemini,
  generateJudgeQuestionWithGemini,
} from './server/gemini.ts';
import {
  deleteSimulation,
  getSimulationById,
  isValidSimulationId,
  listSimulations,
  saveSimulation,
} from './server/storage.ts';
import type {
  JudgeRole,
  Language,
  ProjectAnalysis,
  ProjectSubmission,
  QATurn,
  SimulationMode,
  SimulationSession,
} from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_LANGUAGES = new Set<Language>(['english', 'hindi', 'hinglish']);
const ALLOWED_ROLES = new Set<JudgeRole>(['technical', 'business', 'impact']);
const ALLOWED_MODES = new Set<SimulationMode>(['single', 'panel']);
const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'image/png',
  'image/jpeg',
]);

function formatGeminiError(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Unexpected server error';
  console.error('[Gemini API Error]:', message);
  if (message.includes('GEMINI_API_KEY is not configured') || message.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Check Settings > Secrets.',
    };
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please verify your API key in Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota exceeded for the configured API key. Please wait a moment or check your Gemini API plan and billing details.',
    };
  }
  return { status: 500, message };
}

function validateProjectSubmission(p: unknown): { ok: true; data: ProjectSubmission } | { ok: false; error: string } {
  if (!p || typeof p !== 'object') {
    return { ok: false, error: 'Project submission payload is required.' };
  }
  const obj = p as Record<string, unknown>;
  const requiredFields: Array<[keyof ProjectSubmission, string]> = [
    ['projectName', 'Project Name'],
    ['projectDescription', 'Project Description'],
    ['problemStatement', 'Problem Statement'],
    ['proposedSolution', 'Proposed Solution'],
    ['targetAudience', 'Target Audience'],
    ['technologyStack', 'Technology Stack'],
    ['keyFeatures', 'Key Features'],
    ['innovationUniqueness', 'Innovation and Uniqueness'],
    ['realWorldImpact', 'Real-world Impact'],
  ];

  for (const [key, label] of requiredFields) {
    const val = obj[key];
    if (typeof val !== 'string' || val.trim().length < 2) {
      return { ok: false, error: `${label} is required.` };
    }
    if (val.length > 8000) {
      return { ok: false, error: `${label} exceeds maximum length.` };
    }
  }

  return {
    ok: true,
    data: {
      projectName: String(obj.projectName).trim(),
      projectDescription: String(obj.projectDescription).trim(),
      problemStatement: String(obj.problemStatement).trim(),
      proposedSolution: String(obj.proposedSolution).trim(),
      targetAudience: String(obj.targetAudience).trim(),
      technologyStack: String(obj.technologyStack).trim(),
      keyFeatures: String(obj.keyFeatures).trim(),
      innovationUniqueness: String(obj.innovationUniqueness).trim(),
      businessModel: typeof obj.businessModel === 'string' ? obj.businessModel.trim().slice(0, 6000) : '',
      realWorldImpact: String(obj.realWorldImpact).trim(),
      fullPitchText: typeof obj.fullPitchText === 'string' ? obj.fullPitchText.trim().slice(0, 12000) : '',
      uploadedFileName:
        typeof obj.uploadedFileName === 'string' ? obj.uploadedFileName.trim().slice(0, 200) : undefined,
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    const key = process.env.GEMINI_API_KEY?.trim();
    res.json({
      ok: true,
      geminiConfigured: Boolean(key && key !== 'MY_GEMINI_API_KEY'),
      storage: 'local-file-json',
    });
  });

  app.post('/api/analyze-project', async (req, res) => {
    try {
      const { project, language = 'english', documentText, documentBase64, documentMimeType } = req.body ?? {};
      const validProject = validateProjectSubmission(project);
      if (!validProject.ok) {
        return res.status(400).json({ error: validProject.error });
      }
      const lang: Language = ALLOWED_LANGUAGES.has(language) ? language : 'english';

      let safeBase64: string | undefined;
      let safeMime: string | undefined;
      if (typeof documentBase64 === 'string' && typeof documentMimeType === 'string') {
        if (!ALLOWED_UPLOAD_MIMES.has(documentMimeType)) {
          return res.status(400).json({ error: 'Unsupported uploaded file format.' });
        }
        if (documentBase64.length > 7_500_000) {
          return res.status(400).json({ error: 'Uploaded file is too large (max ~5MB).' });
        }
        safeBase64 = documentBase64;
        safeMime = documentMimeType;
      }

      const analysis = await analyzeProjectWithGemini({
        project: validProject.data,
        language: lang,
        documentText: typeof documentText === 'string' ? documentText.slice(0, 15000) : undefined,
        documentBase64: safeBase64,
        documentMimeType: safeMime,
      });

      res.json({ analysis });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/simulation/question', async (req, res) => {
    try {
      const {
        project,
        analysis,
        judgeRole,
        mode = 'single',
        language = 'english',
        askedQuestions = [],
        questionNumber = 1,
        totalQuestions = 9,
      } = req.body ?? {};

      const validProject = validateProjectSubmission(project);
      if (!validProject.ok) {
        return res.status(400).json({ error: validProject.error });
      }
      if (!analysis || typeof analysis !== 'object') {
        return res.status(400).json({ error: 'Project analysis is required.' });
      }
      if (!ALLOWED_ROLES.has(judgeRole)) {
        return res.status(400).json({ error: 'Invalid judge role.' });
      }

      const generated = await generateJudgeQuestionWithGemini({
        project: validProject.data,
        analysis: analysis as ProjectAnalysis,
        judgeRole,
        mode: ALLOWED_MODES.has(mode) ? mode : 'single',
        language: ALLOWED_LANGUAGES.has(language) ? language : 'english',
        askedQuestions: Array.isArray(askedQuestions) ? askedQuestions : [],
        questionNumber: Number(questionNumber) || 1,
        totalQuestions: Number(totalQuestions) || 9,
      });

      res.json({ question: generated });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/simulation/evaluate', async (req, res) => {
    try {
      const {
        project,
        analysis,
        judgeRole,
        category = 'General',
        question,
        userAnswer,
        language = 'english',
        allowFollowUp = true,
      } = req.body ?? {};

      const validProject = validateProjectSubmission(project);
      if (!validProject.ok) {
        return res.status(400).json({ error: validProject.error });
      }
      if (!ALLOWED_ROLES.has(judgeRole)) {
        return res.status(400).json({ error: 'Invalid judge role.' });
      }
      if (typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'Question text is required.' });
      }
      if (typeof userAnswer !== 'string' || userAnswer.trim().length < 2) {
        return res.status(400).json({ error: 'Please provide an answer before submitting.' });
      }

      const evaluation = await evaluateAnswerWithGemini({
        project: validProject.data,
        analysis: analysis as ProjectAnalysis,
        judgeRole,
        category: String(category).slice(0, 120),
        question: question.trim().slice(0, 2000),
        userAnswer: userAnswer.trim().slice(0, 6000),
        language: ALLOWED_LANGUAGES.has(language) ? language : 'english',
        allowFollowUp: Boolean(allowFollowUp),
      });

      res.json({ evaluation });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/simulation/finalize', async (req, res) => {
    try {
      const { session } = req.body ?? {};
      if (!session || typeof session !== 'object') {
        return res.status(400).json({ error: 'Simulation session is required.' });
      }
      const s = session as SimulationSession;
      if (!isValidSimulationId(s.id)) {
        return res.status(400).json({ error: 'Invalid simulation ID.' });
      }

      const lang: Language = ALLOWED_LANGUAGES.has(s.language) ? s.language : 'english';
      const turns: QATurn[] = Array.isArray(s.turns) ? s.turns : [];

      const report = await generateFinalReportWithGemini({
        project: s.project,
        analysis: s.analysis,
        turns,
        language: lang,
      });

      const completedSession: SimulationSession = {
        ...s,
        status: 'completed',
        updatedAt: new Date().toISOString(),
        report,
      };

      const saved = await saveSimulation(completedSession);
      res.json({ session: saved });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/simulation/coach', async (req, res) => {
    try {
      const { session } = req.body ?? {};
      if (!session || typeof session !== 'object') {
        return res.status(400).json({ error: 'Simulation session is required.' });
      }
      const s = session as SimulationSession;
      if (!s.report) {
        return res.status(400).json({ error: 'Final report is required before generating coaching plan.' });
      }

      const coach = await generateCoachPlanWithGemini({
        project: s.project,
        analysis: s.analysis,
        turns: Array.isArray(s.turns) ? s.turns : [],
        report: s.report,
        language: ALLOWED_LANGUAGES.has(s.language) ? s.language : 'english',
      });

      const updated: SimulationSession = {
        ...s,
        coach,
        updatedAt: new Date().toISOString(),
      };
      const saved = await saveSimulation(updated);
      res.json({ session: saved });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/simulations', (_req, res) => {
    const simulations = listSimulations();
    res.json({ simulations });
  });

  app.get('/api/simulations/:id', (req, res) => {
    const { id } = req.params;
    if (!isValidSimulationId(id)) {
      return res.status(400).json({ error: 'Invalid simulation ID.' });
    }
    const sim = getSimulationById(id);
    if (!sim) {
      return res.status(404).json({ error: 'Simulation not found.' });
    }
    res.json({ simulation: sim });
  });

  app.post('/api/simulations', async (req, res) => {
    try {
      const { session } = req.body ?? {};
      if (!session || typeof session !== 'object') {
        return res.status(400).json({ error: 'Simulation session is required.' });
      }
      const s = session as SimulationSession;
      const id = s.id && isValidSimulationId(s.id) ? s.id : `sim_${crypto.randomUUID().slice(0, 12)}`;
      const saved = await saveSimulation({ ...s, id });
      res.json({ simulation: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save simulation.' });
    }
  });

  app.put('/api/simulations/:id', async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidSimulationId(id)) {
        return res.status(400).json({ error: 'Invalid simulation ID.' });
      }
      const { session } = req.body ?? {};
      if (!session || typeof session !== 'object') {
        return res.status(400).json({ error: 'Simulation session payload is required.' });
      }
      const saved = await saveSimulation({ ...(session as SimulationSession), id });
      res.json({ simulation: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update simulation.' });
    }
  });

  app.delete('/api/simulations/:id', async (req, res) => {
    const { id } = req.params;
    if (!isValidSimulationId(id)) {
      return res.status(400).json({ error: 'Invalid simulation ID.' });
    }
    const deleted = await deleteSimulation(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Simulation not found.' });
    }
    res.json({ deleted: true });
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const distIndex = path.resolve(distPath, 'index.html');
  const useDevVite = process.env.NODE_ENV === 'development' || !fs.existsSync(distIndex);

  if (useDevVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Judge Simulator AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
