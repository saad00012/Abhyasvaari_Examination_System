import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AttemptStatus } from '@examprep/shared-types';
import { canTransitionAttempt, assertAttemptTransition } from './state-machine.js';

describe('AttemptStateMachine', () => {
  it('allows valid lifecycle transitions', () => {
    assert.equal(
      canTransitionAttempt(AttemptStatus.CREATED, AttemptStatus.IN_PROGRESS),
      true,
    );
    assert.equal(
      canTransitionAttempt(AttemptStatus.IN_PROGRESS, AttemptStatus.SUBMITTING),
      true,
    );
    assert.equal(
      canTransitionAttempt(AttemptStatus.SUBMITTING, AttemptStatus.SUBMITTED),
      true,
    );
    assert.equal(
      canTransitionAttempt(AttemptStatus.SUBMITTED, AttemptStatus.EVALUATED),
      true,
    );
  });

  it('rejects invalid transitions', () => {
    assert.equal(
      canTransitionAttempt(AttemptStatus.CREATED, AttemptStatus.EVALUATED),
      false,
    );
    assert.equal(
      canTransitionAttempt(AttemptStatus.CANCELLED, AttemptStatus.IN_PROGRESS),
      false,
    );
    assert.throws(() =>
      assertAttemptTransition(AttemptStatus.EVALUATED, AttemptStatus.IN_PROGRESS),
    );
  });
});
