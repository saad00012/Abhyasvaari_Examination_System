# Architecture Decision Records (ADRs)

## ADR-001: Modular Monolith Stack
- **Decision**: Use Next.js App Router (`apps/web`), NestJS (`apps/api`), BullMQ (`apps/worker`), Prisma + PostgreSQL (`packages/database`), Redis/Valkey, and hosted Supabase Auth.
- **Rationale**: Balances clean separation of concerns (API vs background worker vs frontend) with operational simplicity.
