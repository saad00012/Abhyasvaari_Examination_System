# Exam Engine

Server-authoritative exam lifecycle implemented in `packages/exam-engine`:
- States: `CREATED`, `IN_PROGRESS`, `SUBMITTING`, `SUBMITTED`, `EVALUATED`, `EXPIRED`, `CANCELLED`, `INVALIDATED`.
- All state transitions are validated against an explicit transition table.
- Answer keys and explanations are never returned during an active attempt.
