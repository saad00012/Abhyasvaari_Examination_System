# Architecture

## Overview
ExamPrep is a modular monolith built with:
- **Frontend (`apps/web`)**: Next.js App Router with `(student)` and `(admin)` route groups.
- **Backend (`apps/api`)**: NestJS REST API under `/api/v1`.
- **Worker (`apps/worker`)**: BullMQ background worker for Excel imports, exam expiry, and notifications.
- **Database (`packages/database`)**: PostgreSQL managed by Prisma.
- **Cache & Queues**: Redis / Valkey.
- **Auth**: Hosted Supabase Auth (JWT + TOTP MFA). NestJS verifies JWTs and enforces PostgreSQL-backed RBAC.
