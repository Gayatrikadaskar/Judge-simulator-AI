export type Language = 'english' | 'hindi' | 'hinglish';

export type JudgeRole = 'technical' | 'business' | 'impact';

export type SimulationMode = 'single' | 'panel';

export type ReadinessCategory =
  | 'Needs Major Improvement'
  | 'Developing'
  | 'Almost Ready'
  | 'Pitch Ready'
  | 'Excellent Preparation';

export interface ProjectSubmission {
  projectName: string;
  projectDescription: string;
  problemStatement: string;
  proposedSolution: string;
  targetAudience: string;
  technologyStack: string;
  keyFeatures: string;
  innovationUniqueness: string;
  businessModel?: string;
  realWorldImpact: string;
  fullPitchText?: string;
  uploadedFileName?: string;
}

export interface ProjectAnalysis {
  summary: string;
  domainCategory: string;
  detectedTechStack: string[];
  coreStrengths: string[];
  identifiedGaps: string[];
  readinessRisks: string[];
  suggestedPitchHook: string;
}

export interface RubricBreakdown {
  relevance: number;
  clarity: number;
  technicalAccuracy: number;
  completeness: number;
  practicalUnderstanding: number;
  confidence: number;
}

export interface AnswerEvaluation {
  score: number;
  rubricBreakdown: RubricBreakdown;
  whatWasGood: string;
  whatWasMissing: string;
  howToImprove: string;
  strongerAnswerExample: string;
  judgeResponse: string;
  shouldFollowUp: boolean;
  followUpQuestion?: string;
}

export interface QATurn {
  id: string;
  questionNumber: number;
  judgeRole: JudgeRole;
  category: string;
  question: string;
  isFollowUp: boolean;
  parentTurnId?: string;
  userAnswer: string;
  evaluation: AnswerEvaluation;
  answeredAt: string;
}

export interface ChecklistItem {
  id: string;
  task: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
}

export interface FinalReport {
  technicalScore: number;
  businessScore: number;
  impactScore: number;
  communicationScore: number;
  overallScore: number;
  readinessCategory: ReadinessCategory;
  projectSummary: string;
  strengths: string[];
  weaknesses: string[];
  missingInformation: string[];
  recommendedImprovements: string[];
  preparationChecklist: ChecklistItem[];
  judgeVerdicts: {
    technical: string;
    business: string;
    impact: string;
  };
  practiceDisclaimer: string;
}

export interface WeakAnswerReview {
  turnId: string;
  judgeRole: JudgeRole;
  question: string;
  originalAnswer: string;
  originalScore: number;
  diagnosis: string;
  betterSampleAnswer: string;
}

export interface AdditionalQuestionSuggestion {
  judgeRole: JudgeRole;
  question: string;
  whyJudgesAskThis: string;
}

export interface CoachPlan {
  weakAnswers: WeakAnswerReview[];
  technicalImprovements: string[];
  businessStrategySuggestions: string[];
  presentationImprovements: string[];
  possibleAdditionalQuestions: AdditionalQuestionSuggestion[];
  personalizedChecklist: string[];
  generatedAt: string;
}

export interface SimulationSession {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: 'in_progress' | 'completed';
  mode: SimulationMode;
  language: Language;
  questionsPerJudge: number;
  totalPlannedQuestions: number;
  project: ProjectSubmission;
  analysis: ProjectAnalysis;
  turns: QATurn[];
  report?: FinalReport;
  coach?: CoachPlan;
}

export interface GeneratedQuestion {
  judgeRole: JudgeRole;
  category: string;
  question: string;
  rationale: string;
  isFollowUp: boolean;
}

export interface DashboardMetrics {
  totalSimulations: number;
  completedSimulations: number;
  averagePitchScore: number | null;
  latestPitchScore: number | null;
}
