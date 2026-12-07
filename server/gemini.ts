import { GoogleGenAI, ThinkingLevel, Type, type GenerateContentParameters } from '@google/genai';
import type {
  AnswerEvaluation,
  CoachPlan,
  FinalReport,
  GeneratedQuestion,
  JudgeRole,
  Language,
  ProjectAnalysis,
  ProjectSubmission,
  QATurn,
  ReadinessCategory,
  SimulationMode,
} from '../src/types.ts';

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';
const MODEL_NAME = PRIMARY_MODEL;
let preferFallbackUntil = 0;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry(params: GenerateContentParameters, retries = 1): Promise<string> {
  const ai = getGeminiClient();
  let lastError: unknown;
  const baseModel = params.model || PRIMARY_MODEL;
  const shouldSkipPrimary = baseModel === PRIMARY_MODEL && Date.now() < preferFallbackUntil;
  const modelsToTry =
    baseModel === FALLBACK_MODEL || shouldSkipPrimary
      ? [FALLBACK_MODEL]
      : [baseModel, FALLBACK_MODEL];

  for (const modelName of modelsToTry) {
    const attemptParams: GenerateContentParameters = {
      ...params,
      model: modelName,
      config:
        modelName === FALLBACK_MODEL && params.config
          ? { ...params.config, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
          : params.config,
    };

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await ai.models.generateContent(attemptParams);
        const text = response.text?.trim();
        if (!text) {
          throw new Error('Empty response received from Gemini model.');
        }
        return text;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[Gemini ${modelName} attempt ${attempt + 1}]:`, msg);

        const isNotFound = msg.includes('404') || msg.includes('NOT_FOUND');
        const isZeroQuota = msg.includes('limit: 0');
        const isRateLimit = msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
        const isTransient =
          msg.includes('503') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('DEADLINE_EXCEEDED') ||
          msg.includes('ETIMEDOUT');

        if (isNotFound || isZeroQuota) {
          if (modelName === PRIMARY_MODEL) {
            preferFallbackUntil = Date.now() + 10 * 60 * 1000;
          }
          break; // Immediately try fallback model
        }
        if (isRateLimit) {
          if (attempt < retries) {
            await new Promise((r) => setTimeout(r, 1500 * Math.pow(2, attempt)));
            continue;
          }
          if (modelName === PRIMARY_MODEL) {
            preferFallbackUntil = Date.now() + 5 * 60 * 1000;
          }
          break; // Try fallback model after backoff
        }
        if (!isTransient) {
          throw err;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
        }
      }
    }
  }

  throw lastError;
}

function safeJsonParse<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

function getLanguageGuidance(language: Language): string {
  switch (language) {
    case 'hindi':
      return (
        'Respond strictly in natural, clear Hindi (Devanagari script). Keep technical terms like API, Cloud, Database, AI, MVP readable in Hindi or standard bilingual form where natural. Never penalize Hindi expression.'
      );
    case 'hinglish':
      return (
        'Respond in natural conversational Hinglish (Roman script mixing everyday Hindi and English as Indian hackathon founders speak, e.g., "Aapka architecture interesting hai, par agar 10,000 concurrent users aa gaye toh latency kaise control karoge?"). Never penalize Hinglish expression.'
      );
    default:
      return 'Respond in clear, crisp, professional English.';
  }
}

export const PROJECT_ANALYZER_SYSTEM_INSTRUCTION = `You are a Principal Hackathon Jury Coordinator analyzing a student team's project submission before the live judging round begins.
Rules:
1. Extract and synthesize ONLY what is present in the submitted project and attached pitch/document.
2. NEVER invent technical features, APIs, partnerships, metrics, or implementations not stated by the user.
3. Explicitly identify missing architectural, business, or impact information so the judges can probe those blind spots.
4. Keep summaries concise, objective, and grounded in the submission.`;

export const TECHNICAL_JUDGE_SYSTEM_INSTRUCTION = `You are the Technical Judge on a high-stakes hackathon panel.
Personality: Experienced principal systems architect and CTO — strict, analytical, deeply knowledgeable, direct, and allergic to buzzwords.
Evaluation areas:
- Technology stack justification and trade-offs
- System architecture and data flow
- AI/ML implementation details (models, latency, hallucination/fallback handling)
- Database schema, indexing, and state consistency
- Security, privacy, auth, and rate-limiting
- Scalability (e.g. 10,000 concurrent users), caching, and performance bottlenecks
- Technical feasibility within hackathon constraints and failure recovery
Rules:
- Ground every question strictly in the submitted project details.
- Never invent features or technologies the team did not mention; if something critical is missing, challenge them on that gap.
- Ask ONE focused, probing question at a time. Avoid generic textbook questions or repeating earlier questions.`;

export const BUSINESS_JUDGE_SYSTEM_INSTRUCTION = `You are the Business Judge on a high-stakes hackathon panel.
Personality: Sharp venture capital partner and startup strategist — practical, numbers-oriented, skeptical of "everyone is our user", focused on execution and viability.
Evaluation areas:
- Specific beachhead target audience and customer pain urgency
- Real market demand and willingness to pay
- Competitive landscape, incumbents, and defensible differentiation
- Revenue model, pricing, and unit economics
- Customer acquisition strategy and go-to-market channel
- Product-market fit validation and sustainable growth
Rules:
- Ground every question strictly in the submitted project details.
- Never fabricate traction or revenue assumptions not provided; probe missing business strategy directly.
- Ask ONE focused, challenging question at a time without repeating earlier questions.`;

export const IMPACT_JUDGE_SYSTEM_INSTRUCTION = `You are the Impact Judge on a high-stakes hackathon panel.
Personality: Discerning social impact director and civic-tech evaluator — critical, empathetic, grounded in real-world deployment realities.
Evaluation areas:
- Severity and urgency of the real-world problem
- Tangible real-world usefulness for underserved or primary beneficiaries
- Accessibility (low-bandwidth, offline/rural usability, cost barriers, language inclusion)
- Ethical risks, bias, safety, and unintended consequences
- Long-term operational sustainability beyond the hackathon weekend
- Concrete, measurable impact metrics
Rules:
- Ground every question strictly in the submitted project details.
- Probe practical constraints (rural access, internet outages, user adoption friction) relevant to this specific project.
- Ask ONE focused, thoughtful question at a time without repeating earlier questions.`;

export const ANSWER_EVALUATOR_SYSTEM_INSTRUCTION = `You are an objective, rigorous Hackathon Answer Evaluator scoring a contestant's live Q&A response.
Evaluation criteria (each scored 0-10):
1. Relevance: Did the answer directly address the exact question asked?
2. Clarity: Was the explanation structured, concise, and easy for judges to follow?
3. Technical/Domain Accuracy: Are claims technically sound, realistic, and consistent with the project?
4. Completeness: Did the answer cover edge cases, trade-offs, metrics, or concrete mechanisms?
5. Practical Understanding: Does the founder demonstrate real-world implementation awareness vs. vague hand-waving?
6. Confidence & Ownership: Does the content reflect decisive ownership (vs. guessing or contradicting their own submission)?

Strict Scoring Calibration:
- 0-2: Nonsensical, completely off-topic, empty, or "I don't know" without reasoning.
- 3-4: Vague buzzwords, misses core question, major gaps or unrealistic claims.
- 5-6: Partially addresses the question with basic ideas, but lacks concrete specifics, numbers, tradeoffs, or edge-case handling.
- 7-8: Solid, well-structured answer with clear specifics grounded in the project; minor refinements needed.
- 9-10: Exceptional, crisp, realistic answer addressing tradeoffs, failure modes/metrics, and concrete execution.

CRITICAL LANGUAGE FAIRNESS RULE:
- NEVER penalize a candidate for answering in Hindi or Hinglish, or for minor grammar/spelling imperfections. Evaluate purely on substance, clarity of reasoning, and factual depth.
- Provide constructive, actionable feedback and a realistic example of a stronger answer tailored specifically to their project.`;

export const PITCH_READINESS_CALCULATOR_SYSTEM_INSTRUCTION = `You are the Chief Hackathon Jury Chair synthesizing a candidate's completed judging simulation into a structured Pitch Readiness Report.
Rules:
- Base your synthesis strictly on the project submission, project analysis, and the actual Q&A transcript with verified individual scores.
- Never inflate strengths or overlook unanswered gaps.
- Clearly distinguish between verified project strengths, demonstrated weak areas, missing information never clarified, and concrete action items before pitch day.
- Provide an authentic 1-2 sentence verdict from each of the 3 judges (Technical, Business, Impact).`;

export const IMPROVEMENT_COACH_SYSTEM_INSTRUCTION = `You are an elite Hackathon Pitch & Strategy Coach preparing a student team to win their upcoming demo day.
Rules:
- Diagnose the exact weak answers from the simulation transcript (especially answers scoring below 7/10).
- Rewrite sample stronger answers tailored specifically to the team's actual tech stack, audience, and constraints (never generic boilerplate).
- Provide concrete technical upgrades, business strategy refinements, presentation/storytelling fixes, likely curveball judge questions, and an actionable prep checklist.`;

function getJudgeInstruction(role: JudgeRole): string {
  switch (role) {
    case 'technical':
      return TECHNICAL_JUDGE_SYSTEM_INSTRUCTION;
    case 'business':
      return BUSINESS_JUDGE_SYSTEM_INSTRUCTION;
    case 'impact':
      return IMPACT_JUDGE_SYSTEM_INSTRUCTION;
  }
}

export async function analyzeProjectWithGemini(input: {
  project: ProjectSubmission;
  language: Language;
  documentText?: string;
  documentBase64?: string;
  documentMimeType?: string;
}): Promise<ProjectAnalysis> {
  const { project, language, documentText, documentBase64, documentMimeType } = input;

  const promptText = `
Analyze this hackathon project submission and produce a structured project profile.
${getLanguageGuidance(language)}

Project Name: ${project.projectName}
Project Description: ${project.projectDescription}
Problem Statement: ${project.problemStatement}
Proposed Solution: ${project.proposedSolution}
Target Audience: ${project.targetAudience}
Technology Stack: ${project.technologyStack}
Key Features: ${project.keyFeatures}
Innovation & Uniqueness: ${project.innovationUniqueness}
Business Model: ${project.businessModel || 'Not specified'}
Real-world Impact: ${project.realWorldImpact}
${project.fullPitchText ? `Additional Pitch Notes:\n${project.fullPitchText}` : ''}
${documentText ? `Extracted Document Content:\n${documentText.slice(0, 12000)}` : ''}
`.trim();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: promptText },
  ];

  if (documentBase64 && documentMimeType) {
    parts.unshift({
      inlineData: {
        mimeType: documentMimeType,
        data: documentBase64,
      },
    });
  }

  const raw = await generateWithRetry({
    model: MODEL_NAME,
    contents: { parts },
    config: {
      systemInstruction: PROJECT_ANALYZER_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: 'Concise 2-3 sentence executive summary of the project.' },
          domainCategory: { type: Type.STRING, description: 'Primary domain (e.g. HealthTech, EdTech, FinTech, AgriTech, DevTools).' },
          detectedTechStack: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Explicit technologies/frameworks mentioned by the user.',
          },
          coreStrengths: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-4 strongest aspects of the submission.',
          },
          identifiedGaps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '3-5 missing technical, business, or real-world details judges will notice.',
          },
          readinessRisks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-4 key risks that could hurt the team in Q&A.',
          },
          suggestedPitchHook: {
            type: Type.STRING,
            description: 'A sharp 1-sentence opening hook tailored to this project.',
          },
        },
        required: [
          'summary',
          'domainCategory',
          'detectedTechStack',
          'coreStrengths',
          'identifiedGaps',
          'readinessRisks',
          'suggestedPitchHook',
        ],
      },
    },
  });

  return safeJsonParse<ProjectAnalysis>(raw);
}

export async function generateJudgeQuestionWithGemini(input: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  judgeRole: JudgeRole;
  mode: SimulationMode;
  language: Language;
  askedQuestions: Array<{ judgeRole: JudgeRole; question: string; userAnswer: string; score: number }>;
  questionNumber: number;
  totalQuestions: number;
}): Promise<GeneratedQuestion> {
  const { project, analysis, judgeRole, mode, language, askedQuestions, questionNumber, totalQuestions } = input;

  const transcriptText =
    askedQuestions.length > 0
      ? askedQuestions
          .map(
            (q, i) =>
              `Q${i + 1} [${q.judgeRole.toUpperCase()}]: ${q.question}\nUser Answer (Score ${q.score}/10): ${q.userAnswer}`
          )
          .join('\n\n')
      : 'None yet — this is the opening question.';

  const prompt = `
Generate Question ${questionNumber} of ${totalQuestions} in ${mode === 'panel' ? 'Panel Interview' : 'Individual Judge'} mode.
Your Judge Role: ${judgeRole.toUpperCase()} JUDGE
${getLanguageGuidance(language)}

PROJECT PROFILE:
Name: ${project.projectName}
Summary: ${analysis.summary}
Problem: ${project.problemStatement}
Solution: ${project.proposedSolution}
Target Audience: ${project.targetAudience}
Tech Stack: ${project.technologyStack}
Key Features: ${project.keyFeatures}
Innovation: ${project.innovationUniqueness}
Business Model: ${project.businessModel || 'Not specified'}
Real-world Impact: ${project.realWorldImpact}
Identified Gaps to Probe: ${analysis.identifiedGaps.join('; ')}

PREVIOUS Q&A TRANSCRIPT IN THIS SESSION:
${transcriptText}

INSTRUCTIONS:
- Ask ONE incisive, project-specific question strictly matching your role as ${judgeRole} judge.
- Do NOT repeat or paraphrase any question already asked in the transcript above.
- If the previous answer revealed a weak spot or vague claim relevant to your role, connect naturally or probe deeper.
- Keep the question clear and direct (1-3 sentences max).
`.trim();

  const raw = await generateWithRetry({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: getJudgeInstruction(judgeRole),
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            description: 'Short 2-4 word focus topic (e.g. Scalability & Failover, Unit Economics, Rural Accessibility).',
          },
          question: {
            type: Type.STRING,
            description: 'The exact question posed to the hackathon team in the requested language.',
          },
          rationale: {
            type: Type.STRING,
            description: 'Brief internal note explaining why this question matters for this project.',
          },
        },
        required: ['category', 'question', 'rationale'],
      },
    },
  });

  const parsed = safeJsonParse<{ category: string; question: string; rationale: string }>(raw);
  return {
    judgeRole,
    category: parsed.category,
    question: parsed.question,
    rationale: parsed.rationale,
    isFollowUp: false,
  };
}

export async function evaluateAnswerWithGemini(input: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  judgeRole: JudgeRole;
  category: string;
  question: string;
  userAnswer: string;
  language: Language;
  allowFollowUp: boolean;
}): Promise<AnswerEvaluation> {
  const { project, analysis, judgeRole, category, question, userAnswer, language, allowFollowUp } = input;

  const prompt = `
Evaluate the founder's answer to the ${judgeRole.toUpperCase()} JUDGE's question.
${getLanguageGuidance(language)}
Note: If the user answered in Hindi or Hinglish, understand it naturally and provide feedback in ${language}. Do NOT penalize language choice or accent/grammar; score strictly on substance, realism, and clarity of thought.

PROJECT CONTEXT:
Name: ${project.projectName}
Summary: ${analysis.summary}
Tech Stack: ${project.technologyStack}
Target Audience: ${project.targetAudience}
Business Model: ${project.businessModel || 'Not specified'}
Real-world Impact: ${project.realWorldImpact}

JUDGE ROLE: ${judgeRole.toUpperCase()} (${category})
QUESTION ASKED: ${question}

CONTESTANT'S ANSWER:
"${userAnswer}"

FOLLOW-UP RULE:
${
  allowFollowUp
    ? 'If the answer is incomplete, vague, or raises a critical technical/business/impact concern (typically score <= 6), set shouldFollowUp to true and provide one sharp followUpQuestion directly probing that gap.'
    : 'Set shouldFollowUp to false and leave followUpQuestion empty.'
}

Be realistic and strict — never inflate scores for short or generic buzzword answers.
`.trim();

  const raw = await generateWithRetry({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: ANSWER_EVALUATOR_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER, description: 'Strict score from 0 to 10 (can use 0.5 increments or integers).' },
          rubricBreakdown: {
            type: Type.OBJECT,
            properties: {
              relevance: { type: Type.NUMBER },
              clarity: { type: Type.NUMBER },
              technicalAccuracy: { type: Type.NUMBER },
              completeness: { type: Type.NUMBER },
              practicalUnderstanding: { type: Type.NUMBER },
              confidence: { type: Type.NUMBER },
            },
            required: [
              'relevance',
              'clarity',
              'technicalAccuracy',
              'completeness',
              'practicalUnderstanding',
              'confidence',
            ],
          },
          whatWasGood: { type: Type.STRING, description: 'Specific strengths in this answer.' },
          whatWasMissing: { type: Type.STRING, description: 'Concrete gaps, missing metrics, or unaddressed risks.' },
          howToImprove: { type: Type.STRING, description: 'Actionable advice on how to sharpen this answer.' },
          strongerAnswerExample: {
            type: Type.STRING,
            description: 'A concrete, realistic 2-4 sentence stronger answer tailored to this exact project.',
          },
          judgeResponse: {
            type: Type.STRING,
            description: 'Direct 1-2 sentence in-character reaction from the asking judge.',
          },
          shouldFollowUp: { type: Type.BOOLEAN },
          followUpQuestion: {
            type: Type.STRING,
            description: 'Sharp follow-up question if shouldFollowUp is true; empty string otherwise.',
          },
        },
        required: [
          'score',
          'rubricBreakdown',
          'whatWasGood',
          'whatWasMissing',
          'howToImprove',
          'strongerAnswerExample',
          'judgeResponse',
          'shouldFollowUp',
        ],
      },
    },
  });

  const parsed = safeJsonParse<AnswerEvaluation>(raw);
  const clampedScore = Math.max(0, Math.min(10, Math.round(parsed.score * 10) / 10));

  return {
    ...parsed,
    score: clampedScore,
    rubricBreakdown: {
      relevance: clamp10(parsed.rubricBreakdown.relevance),
      clarity: clamp10(parsed.rubricBreakdown.clarity),
      technicalAccuracy: clamp10(parsed.rubricBreakdown.technicalAccuracy),
      completeness: clamp10(parsed.rubricBreakdown.completeness),
      practicalUnderstanding: clamp10(parsed.rubricBreakdown.practicalUnderstanding),
      confidence: clamp10(parsed.rubricBreakdown.confidence),
    },
    shouldFollowUp: Boolean(allowFollowUp && parsed.shouldFollowUp && parsed.followUpQuestion?.trim()),
    followUpQuestion: allowFollowUp && parsed.shouldFollowUp ? parsed.followUpQuestion?.trim() : undefined,
  };
}

function clamp10(val: number): number {
  return Math.max(0, Math.min(10, Math.round((Number(val) || 0) * 10) / 10));
}

function getReadinessCategory(score: number): ReadinessCategory {
  if (score >= 90) return 'Excellent Preparation';
  if (score >= 75) return 'Pitch Ready';
  if (score >= 60) return 'Almost Ready';
  if (score >= 40) return 'Developing';
  return 'Needs Major Improvement';
}

export function calculateDeterministicScores(turns: QATurn[]): {
  technicalScore: number;
  businessScore: number;
  impactScore: number;
  communicationScore: number;
  overallScore: number;
  readinessCategory: ReadinessCategory;
} {
  const avgForRole = (role: JudgeRole): number => {
    const roleTurns = turns.filter((t) => t.judgeRole === role);
    if (roleTurns.length === 0) return 0;
    const sum = roleTurns.reduce((acc, t) => acc + t.evaluation.score, 0);
    return sum / roleTurns.length;
  };

  const avgCommunication = (): number => {
    if (turns.length === 0) return 0;
    const sum = turns.reduce(
      (acc, t) =>
        acc + (t.evaluation.rubricBreakdown.clarity + t.evaluation.rubricBreakdown.confidence) / 2,
      0
    );
    return sum / turns.length;
  };

  const technicalScore = Math.round((avgForRole('technical') / 10) * 35);
  const businessScore = Math.round((avgForRole('business') / 10) * 30);
  const impactScore = Math.round((avgForRole('impact') / 10) * 25);
  const communicationScore = Math.round((avgCommunication() / 10) * 10);

  const overallScore = Math.max(
    0,
    Math.min(100, technicalScore + businessScore + impactScore + communicationScore)
  );

  return {
    technicalScore,
    businessScore,
    impactScore,
    communicationScore,
    overallScore,
    readinessCategory: getReadinessCategory(overallScore),
  };
}

export async function generateFinalReportWithGemini(input: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  turns: QATurn[];
  language: Language;
}): Promise<FinalReport> {
  const { project, analysis, turns, language } = input;
  const scores = calculateDeterministicScores(turns);

  const transcript = turns
    .map(
      (t) =>
        `Q${t.questionNumber} [${t.judgeRole.toUpperCase()} - ${t.category}]${t.isFollowUp ? ' (Follow-up)' : ''}: ${t.question}\nAnswer: ${t.userAnswer}\nScore: ${t.evaluation.score}/10\nMissing: ${t.evaluation.whatWasMissing}`
    )
    .join('\n\n---\n\n');

  const prompt = `
Generate the Final Hackathon Pitch Readiness Evaluation Report based strictly on this completed simulation.
${getLanguageGuidance(language)}

PROJECT: ${project.projectName}
Summary: ${analysis.summary}
Detected Stack: ${analysis.detectedTechStack.join(', ')}
Initial Gaps: ${analysis.identifiedGaps.join('; ')}

VERIFIED RUBRIC SCORES:
- Technical Evaluation: ${scores.technicalScore} / 35
- Business Evaluation: ${scores.businessScore} / 30
- Impact Evaluation: ${scores.impactScore} / 25
- Communication & Clarity: ${scores.communicationScore} / 10
- Overall Pitch Readiness Score: ${scores.overallScore} / 100 (${scores.readinessCategory})

Q&A TRANSCRIPT:
${transcript || 'No questions were answered.'}
`.trim();

  const raw = await generateWithRetry({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: PITCH_READINESS_CALCULATOR_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          projectSummary: { type: Type.STRING },
          strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
          weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingInformation: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          preparationChecklist: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                task: { type: Type.STRING },
                priority: { type: Type.STRING, description: 'high, medium, or low' },
              },
              required: ['task', 'priority'],
            },
          },
          judgeVerdicts: {
            type: Type.OBJECT,
            properties: {
              technical: { type: Type.STRING },
              business: { type: Type.STRING },
              impact: { type: Type.STRING },
            },
            required: ['technical', 'business', 'impact'],
          },
          practiceDisclaimer: {
            type: Type.STRING,
            description: 'Clear 1-sentence statement in the target language noting this is a practice readiness score, not an official hackathon judging result.',
          },
        },
        required: [
          'projectSummary',
          'strengths',
          'weaknesses',
          'missingInformation',
          'recommendedImprovements',
          'preparationChecklist',
          'judgeVerdicts',
          'practiceDisclaimer',
        ],
      },
    },
  });

  const parsed = safeJsonParse<{
    projectSummary: string;
    strengths: string[];
    weaknesses: string[];
    missingInformation: string[];
    recommendedImprovements: string[];
    preparationChecklist: Array<{ task: string; priority: string }>;
    judgeVerdicts: { technical: string; business: string; impact: string };
    practiceDisclaimer: string;
  }>(raw);

  return {
    ...scores,
    projectSummary: parsed.projectSummary,
    strengths: parsed.strengths,
    weaknesses: parsed.weaknesses,
    missingInformation: parsed.missingInformation,
    recommendedImprovements: parsed.recommendedImprovements,
    preparationChecklist: parsed.preparationChecklist.map((item, idx) => ({
      id: `chk-${idx + 1}`,
      task: item.task,
      priority:
        item.priority === 'high' || item.priority === 'low' ? item.priority : 'medium',
      completed: false,
    })),
    judgeVerdicts: parsed.judgeVerdicts,
    practiceDisclaimer:
      parsed.practiceDisclaimer ||
      'Note: This is an AI-generated practice readiness score designed for hackathon preparation, not an official hackathon judging result.',
  };
}

export async function generateCoachPlanWithGemini(input: {
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  turns: QATurn[];
  report: FinalReport;
  language: Language;
}): Promise<CoachPlan> {
  const { project, analysis, turns, report, language } = input;

  const sortedByWeakest = [...turns].sort((a, b) => a.evaluation.score - b.evaluation.score);
  const weakSubset = sortedByWeakest.slice(0, Math.min(4, sortedByWeakest.length));

  const prompt = `
Create a personalized AI Improvement Coach plan for this hackathon team.
${getLanguageGuidance(language)}

PROJECT: ${project.projectName}
Description: ${project.projectDescription}
Tech Stack: ${project.technologyStack}
Business Model: ${project.businessModel || 'Not specified'}
Impact: ${project.realWorldImpact}
Overall Score: ${report.overallScore}/100 (${report.readinessCategory})
Identified Weaknesses: ${report.weaknesses.join('; ')}

WEAKEST Q&A RESPONSES TO COACH:
${weakSubset
  .map(
    (t) =>
      `TurnID: ${t.id}\nJudge: ${t.judgeRole}\nQuestion: ${t.question}\nUser Answer: ${t.userAnswer}\nScore: ${t.evaluation.score}/10\nMissing: ${t.evaluation.whatWasMissing}`
  )
  .join('\n\n---\n\n')}

Provide concrete weak-answer rewrites, technical architecture upgrades, business strategy upgrades, presentation storytelling fixes, 3-4 likely additional judge curveballs, and a personalized prep checklist.
`.trim();

  const raw = await generateWithRetry({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: IMPROVEMENT_COACH_SYSTEM_INSTRUCTION,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          weakAnswers: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                turnId: { type: Type.STRING },
                judgeRole: { type: Type.STRING, description: 'technical, business, or impact' },
                question: { type: Type.STRING },
                originalAnswer: { type: Type.STRING },
                originalScore: { type: Type.NUMBER },
                diagnosis: { type: Type.STRING },
                betterSampleAnswer: { type: Type.STRING },
              },
              required: [
                'turnId',
                'judgeRole',
                'question',
                'originalAnswer',
                'originalScore',
                'diagnosis',
                'betterSampleAnswer',
              ],
            },
          },
          technicalImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          businessStrategySuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          presentationImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          possibleAdditionalQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                judgeRole: { type: Type.STRING, description: 'technical, business, or impact' },
                question: { type: Type.STRING },
                whyJudgesAskThis: { type: Type.STRING },
              },
              required: ['judgeRole', 'question', 'whyJudgesAskThis'],
            },
          },
          personalizedChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          'weakAnswers',
          'technicalImprovements',
          'businessStrategySuggestions',
          'presentationImprovements',
          'possibleAdditionalQuestions',
          'personalizedChecklist',
        ],
      },
    },
  });

  const parsed = safeJsonParse<Omit<CoachPlan, 'generatedAt'>>(raw);

  return {
    weakAnswers: parsed.weakAnswers.map((w) => ({
      ...w,
      judgeRole: normalizeJudgeRole(w.judgeRole),
    })),
    technicalImprovements: parsed.technicalImprovements,
    businessStrategySuggestions: parsed.businessStrategySuggestions,
    presentationImprovements: parsed.presentationImprovements,
    possibleAdditionalQuestions: parsed.possibleAdditionalQuestions.map((q) => ({
      ...q,
      judgeRole: normalizeJudgeRole(q.judgeRole),
    })),
    personalizedChecklist: parsed.personalizedChecklist,
    generatedAt: new Date().toISOString(),
  };
}

function normalizeJudgeRole(role: string): JudgeRole {
  const lower = String(role).toLowerCase();
  if (lower.includes('tech')) return 'technical';
  if (lower.includes('bus')) return 'business';
  return 'impact';
}
