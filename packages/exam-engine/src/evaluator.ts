export interface EvaluatableQuestion {
  questionVersionId: string;
  correctOptionKeys: string[];
  positiveMarks: number;
  negativeMarks: number;
  selectedOptionKey?: string | null;
}

export interface EvaluationSummary {
  score: number;
  maxScore: number;
  percentage: number;
  accuracy: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
}

function toCents(val: number): number {
  return Math.round(val * 100);
}

function fromCents(cents: number): number {
  return Math.round(cents) / 100;
}

export function evaluateAttempt(
  questions: EvaluatableQuestion[],
): EvaluationSummary {
  let scoreCents = 0;
  let maxScoreCents = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  for (const q of questions) {
    maxScoreCents += toCents(q.positiveMarks);
    const selected = q.selectedOptionKey?.trim();

    if (!selected) {
      unansweredCount++;
      continue;
    }

    if (q.correctOptionKeys.includes(selected)) {
      correctCount++;
      scoreCents += toCents(q.positiveMarks);
    } else {
      incorrectCount++;
      scoreCents -= toCents(q.negativeMarks);
    }
  }

  const score = fromCents(scoreCents);
  const maxScore = fromCents(maxScoreCents);
  const attempted = correctCount + incorrectCount;

  const percentage =
    maxScoreCents > 0 ? Number(((scoreCents / maxScoreCents) * 100).toFixed(2)) : 0;
  const accuracy =
    attempted > 0 ? Number(((correctCount / attempted) * 100).toFixed(2)) : 0;

  return {
    score,
    maxScore,
    percentage,
    accuracy,
    correctCount,
    incorrectCount,
    unansweredCount,
  };
}
