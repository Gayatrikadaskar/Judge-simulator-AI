import { jsPDF } from 'jspdf';
import type { SimulationSession } from '../types.ts';

function sanitizeForPdf(text: string): string {
  // jsPDF built-in Helvetica renders Latin/ASCII cleanly; preserve readable spacing for non-ASCII if needed
  return text.replace(/\r\n/g, '\n').trim();
}

export function downloadSimulationPdf(session: SimulationSession): void {
  if (!session.report) return;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 48;
    }
  };

  const addWrappedText = (text: string, fontSize: number, color: [number, number, number], bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(color[0], color[1], color[2]);
    const lines = doc.splitTextToSize(sanitizeForPdf(text), maxWidth) as string[];
    const lineHeight = fontSize * 1.42;
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin, y);
      y += lineHeight;
    }
  };

  const addSectionHeading = (title: string) => {
    ensureSpace(34);
    y += 10;
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y, pageWidth - margin, y);
    y += 18;
    addWrappedText(title, 13, [15, 23, 42], true);
    y += 4;
  };

  // Header Banner
  doc.setFillColor(7, 13, 25);
  doc.rect(0, 0, pageWidth, 112, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(245, 158, 11);
  doc.text('JUDGE SIMULATOR AI — PITCH READINESS REPORT', margin, 34);

  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  const titleLines = doc.splitTextToSize(session.project.projectName, maxWidth - 130) as string[];
  doc.text(titleLines[0] || session.project.projectName, margin, 62);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  const dateLabel = new Date(session.updatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(
    `Mode: ${session.mode === 'panel' ? 'Panel Interview' : 'One Judge at a Time'}  |  Language: ${session.language.toUpperCase()}  |  ${dateLabel}`,
    margin,
    86
  );

  // Score Box on Banner Right
  doc.setFillColor(22, 34, 61);
  doc.roundedRect(pageWidth - margin - 110, 24, 110, 68, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(245, 158, 11);
  doc.text(`${session.report.overallScore}/100`, pageWidth - margin - 55, 58, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  doc.text(session.report.readinessCategory, pageWidth - margin - 55, 78, { align: 'center' });

  y = 134;

  // Practice Disclaimer
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y - 12, maxWidth, 32, 4, 4, 'F');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  const disclaimerLines = doc.splitTextToSize(session.report.practiceDisclaimer, maxWidth - 16) as string[];
  doc.text(disclaimerLines, margin + 8, y + 4);
  y += 34;

  // Pillar Scores Summary
  addSectionHeading('Score Breakdown');
  addWrappedText(
    `Technical Judge: ${session.report.technicalScore}/35   |   Business Judge: ${session.report.businessScore}/30   |   Impact Judge: ${session.report.impactScore}/25   |   Communication: ${session.report.communicationScore}/10`,
    10.5,
    [30, 41, 59],
    true
  );
  y += 6;

  // Project Summary
  addSectionHeading('Project Summary');
  addWrappedText(session.report.projectSummary, 10, [51, 65, 85]);

  // Strengths & Weaknesses
  addSectionHeading('Key Strengths');
  session.report.strengths.forEach((s) => addWrappedText(`• ${s}`, 10, [22, 101, 52]));

  addSectionHeading('Identified Weaknesses & Gaps');
  session.report.weaknesses.forEach((w) => addWrappedText(`• ${w}`, 10, [153, 27, 27]));
  if (session.report.missingInformation.length > 0) {
    y += 4;
    addWrappedText('Missing Information to Clarify:', 10, [30, 41, 59], true);
    session.report.missingInformation.forEach((m) => addWrappedText(`• ${m}`, 9.5, [71, 85, 105]));
  }

  addSectionHeading('Recommended Improvements');
  session.report.recommendedImprovements.forEach((imp, i) =>
    addWrappedText(`${i + 1}. ${imp}`, 10, [30, 41, 59])
  );

  addSectionHeading('Final Preparation Checklist');
  session.report.preparationChecklist.forEach((c) =>
    addWrappedText(`[${c.completed ? 'x' : ' '}] (${c.priority.toUpperCase()}) ${c.task}`, 9.5, [51, 65, 85])
  );

  // Q&A Transcript
  addSectionHeading('Judging Q&A Transcript');
  session.turns.forEach((turn) => {
    ensureSpace(80);
    addWrappedText(
      `Q${turn.questionNumber} [${turn.judgeRole.toUpperCase()} — ${turn.category}]  Score: ${turn.evaluation.score}/10`,
      10.5,
      [15, 23, 42],
      true
    );
    addWrappedText(`Question: ${turn.question}`, 9.5, [30, 41, 59]);
    addWrappedText(`Your Answer: ${turn.userAnswer}`, 9.5, [71, 85, 105]);
    addWrappedText(`Feedback: ${turn.evaluation.howToImprove}`, 9, [30, 64, 175]);
    y += 8;
  });

  const safeFileName = session.project.projectName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  doc.save(`${safeFileName || 'hackathon'}-pitch-readiness-report.pdf`);
}
