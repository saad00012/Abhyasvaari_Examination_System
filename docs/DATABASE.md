# Database

PostgreSQL with Prisma ORM (`packages/database/prisma/schema.prisma`).
- All primary keys are UUIDs.
- `user_profiles` is keyed by the Supabase Auth user UUID with no foreign key into Supabase's `auth` schema.
- Question and exam edits use version snapshots (`question_versions`, `exam_versions`) so historical attempts are never altered.
