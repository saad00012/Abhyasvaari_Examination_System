import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAttempt } from './evaluator.js';

describe('evaluateAttempt', () => {
  it('computes score, negative marks, percentage, and accuracy', () => {
    const res = evaluateAttempt([
      { questionVersionId: 'q1', correctOptionKeys: ['A'], positiveMarks: 2, negativeMarks: 0.5, selectedOptionKey: 'A' },
      { questionVersionId: 'q2', correctOptionKeys: ['B'], positiveMarks: 2, negativeMarks: 0.5, selectedOptionKey: 'C' },
      { questionVersionId: 'q3', correctOptionKeys: ['D'], positiveMarks: 2, negativeMarks: 0.5, selectedOptionKey: null },
    ]);

    assert.equal(res.score, 1.5);
    assert.equal(res.maxScore, 6);
    assert.equal(res.percentage, 25);
    assert.equal(res.accuracy, 50);
    assert.equal(res.correctCount, 1);
    assert.equal(res.incorrectCount, 1);
    assert.equal(res.unansweredCount, 1);
  });

  it('handles zero-attempt and zero-max-marks safely', () => {
    const res = evaluateAttempt([]);
    assert.equal(res.score, 0);
    assert.equal(res.maxScore, 0);
    assert.equal(res.percentage, 0);
    assert.equal(res.accuracy, 0);
  });
});
