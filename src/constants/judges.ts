import type { JudgeRole, Language, ProjectSubmission } from '../types.ts';

export const HERO_PANEL_IMAGE = '/src/assets/images/hero_judge_panel_1796137960676.jpg';

export interface JudgeProfile {
  role: JudgeRole;
  name: string;
  title: string;
  subtitle: string;
  avatar: string;
  accentColor: string;
  badgeText: string;
  personality: string;
  evaluationAreas: string[];
  sampleQuestions: string[];
}

export const JUDGE_PROFILES: Record<JudgeRole, JudgeProfile> = {
  technical: {
    role: 'technical',
    name: 'Dr. Arjun Mehta',
    title: 'Technical Judge',
    subtitle: 'Evaluates technology and architecture.',
    avatar: '/src/assets/images/judge_technical_avatar_1796137961045.jpg',
    accentColor: '#3B82F6',
    badgeText: '35 pts weight',
    personality: 'Experienced, strict, analytical principal architect focused on system reliability.',
    evaluationAreas: [
      'Technology selection & trade-offs',
      'System architecture & database design',
      'AI/ML pipeline & fallback handling',
      'Security, scalability & performance',
    ],
    sampleQuestions: [
      'How will your application handle 10,000 concurrent users without database lockups?',
      'What happens in your workflow if your primary AI API times out or fails?',
    ],
  },
  business: {
    role: 'business',
    name: 'Meera Nair',
    title: 'Business Judge',
    subtitle: 'Evaluates market potential and business strategy.',
    avatar: '/src/assets/images/judge_business_avatar_1796137960635.jpg',
    accentColor: '#F59E0B',
    badgeText: '30 pts weight',
    personality: 'Practical venture partner testing real customer demand, moat, and unit economics.',
    evaluationAreas: [
      'Target audience & market demand',
      'Competitor differentiation',
      'Revenue model & sustainability',
      'Customer acquisition & growth',
    ],
    sampleQuestions: [
      'Why will paying customers switch from existing alternatives to your product?',
      'How do your customer acquisition costs compare with your projected pricing?',
    ],
  },
  impact: {
    role: 'impact',
    name: 'Prof. Vikram Rao',
    title: 'Impact Judge',
    subtitle: 'Evaluates social impact and real-world usefulness.',
    avatar: '/src/assets/images/judge_impact_avatar_1796137962712.jpg',
    accentColor: '#10B981',
    badgeText: '25 pts weight',
    personality: 'Critical, thoughtful civic-tech director focused on accessibility and measurable outcomes.',
    evaluationAreas: [
      'Problem urgency & social benefit',
      'Rural & offline accessibility',
      'Ethical safeguards & inclusivity',
      'Measurable long-term outcomes',
    ],
    sampleQuestions: [
      'Can your solution still help users in rural areas with unstable internet connectivity?',
      'How will you objectively measure your real-world impact six months after launch?',
    ],
  },
};

export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string; nativeHint: string }> = [
  { value: 'english', label: 'English', nativeHint: 'EN' },
  { value: 'hindi', label: 'Hindi', nativeHint: 'हिन्दी' },
  { value: 'hinglish', label: 'Hinglish', nativeHint: 'HI+EN' },
];

export const SAMPLE_PROJECT: ProjectSubmission = {
  projectName: 'GraminMed AI',
  projectDescription:
    'An offline-first multilingual triage and rural clinic coordination platform that helps community health workers screen patients early and route urgent cases to district doctors.',
  problemStatement:
    'Over 65% of rural primary health centers face severe doctor shortages and intermittent 2G/3G connectivity, causing delayed diagnosis for high-risk maternal and chronic conditions.',
  proposedSolution:
    'A lightweight mobile web app with on-device symptom intake, cached regional language voice prompts, and cloud sync that prioritizes urgent referrals when connectivity returns.',
  targetAudience:
    'ASHA community health workers, rural primary health centers (PHCs), and district medical officers across Tier-3 and rural districts.',
  technologyStack:
    'React, TypeScript, IndexedDB (offline queue), Node.js, PostgreSQL, Gemini API for structured clinical note summarization, and Web Speech API.',
  keyFeatures:
    'Offline patient intake queue, multilingual voice-guided symptom screening (Hindi/English/regional), automatic urgency scoring, and doctor tele-triage dashboard.',
  innovationUniqueness:
    'Combines deterministic medical red-flag rules offline with cloud AI summarization only when synced, avoiding blind LLM hallucinations in critical triage.',
  businessModel:
    'B2G SaaS licensing to state health missions and CSR-sponsored district health deployments priced per active clinic per month.',
  realWorldImpact:
    'Cuts preliminary screening-to-referral delays from 48 hours to under 30 minutes for urgent maternal and infectious cases in low-connectivity villages.',
  fullPitchText: '',
};
