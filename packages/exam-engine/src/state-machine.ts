import { AttemptStatus } from '@examprep/shared-types';

const ALLOWED_TRANSITIONS: Record<AttemptStatus, readonly AttemptStatus[]> = {
  [AttemptStatus.CREATED]: [
    AttemptStatus.IN_PROGRESS,
    AttemptStatus.CANCELLED,
    AttemptStatus.EXPIRED,
  ],
  [AttemptStatus.IN_PROGRESS]: [
    AttemptStatus.SUBMITTING,
    AttemptStatus.EXPIRED,
    AttemptStatus.CANCELLED,
    AttemptStatus.INVALIDATED,
  ],
  [AttemptStatus.SUBMITTING]: [
    AttemptStatus.SUBMITTED,
    AttemptStatus.IN_PROGRESS, // recovery if transient failure before commit
    AttemptStatus.EXPIRED,
  ],
  [AttemptStatus.SUBMITTED]: [
    AttemptStatus.EVALUATED,
    AttemptStatus.INVALIDATED,
  ],
  [AttemptStatus.EVALUATED]: [AttemptStatus.INVALIDATED],
  [AttemptStatus.EXPIRED]: [AttemptStatus.EVALUATED, AttemptStatus.INVALIDATED],
  [AttemptStatus.CANCELLED]: [],
  [AttemptStatus.INVALIDATED]: [],
};

export function canTransitionAttempt(
  from: AttemptStatus,
  to: AttemptStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertAttemptTransition(
  from: AttemptStatus,
  to: AttemptStatus,
): void {
  if (!canTransitionAttempt(from, to)) {
    throw new Error(`Invalid attempt state transition: ${from} -> ${to}`);
  }
}
