# Security & Privacy

- Supabase Auth is the sole identity provider.
- NestJS verifies JWTs and enforces PostgreSQL RBAC (`roles`, `permissions`, `user_roles`, `role_permissions`).
- Admin routes enforce `aal2` MFA.
- Designed with India's DPDP Act 2023 in mind (data minimization, export, deletion workflows).
