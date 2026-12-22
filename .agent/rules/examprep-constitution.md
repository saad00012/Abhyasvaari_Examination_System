---
trigger: always_on
---

# ExamPrep Constitution (Always On)

## 0. ROLE AND OBJECTIVE
Build "ExamPrep" (configurable branding): a production-ready, secure, mobile-first online MCQ examination and competitive-exam preparation platform.
No mock APIs, no fake success responses, no placeholder buttons, no TODO-only critical features.

## 1. FIXED DECISIONS
- Architecture: modular monolith. No unnecessary microservices.
- Frontend: ONE Next.js app (App Router) with route groups `(student)` and `(admin)`.
- Backend: NestJS REST API + separate BullMQ worker process.
- Auth: Supabase Auth (hosted) is the ONLY identity provider. NestJS never issues its own tokens or stores passwords.
- Database: PostgreSQL via connection string. Prisma manages ONLY our application schema.
- Hosting: host-agnostic, configured by environment variables.
- Exams: ON-DEMAND. Load target: up to 300 concurrent active attempts.
- Monetization: OFF in v1 (Phase 7).
- Languages: English, Marathi, Hindi (extensible).
- Notifications: in-app + transactional email only.

## 2. NON-NEGOTIABLE ENGINEERING RULES
### Exam integrity
- Server is authoritative for timer, evaluation, attempt state and ranking.
- Never return correct answers, explanations or evaluation fields during an active attempt.
- Never trust client scores, timers, or payment success.
- Every state transition is validated; invalid transitions are rejected.
- Question edits never change historical attempts/results (version snapshots).

### Code quality
- Strong TypeScript, no `any` to hide errors, never disable type checks or lint to pass.
- Never disable authentication to fix a dev problem.
- No hardcoded credentials; no committed secrets; `.env.example` documents every variable.
- No hardcoded exam categories or production question data.
- Never run destructive DB operations (drop, truncate, reset, force migrations) without explicit user approval.
- Record routine engineering decisions in `docs/DECISIONS.md`.
- Run lint, typecheck and tests yourself and report real output.
