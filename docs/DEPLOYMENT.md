# Deployment

## Local Development
1. Copy `.env.example` to `.env` and fill in Supabase credentials.
2. Start Postgres & Redis: `docker compose up -d`
3. Run migrations & seed: `pnpm db:migrate && pnpm db:seed`
4. Start dev servers: `pnpm dev`

## Production (Hostinger KVM4 + Ubuntu + Coolify)

This repository includes production multi-stage Dockerfiles for all three apps and a single `docker-compose.prod.yml` stack designed for Coolify.

### 1. DNS Setup
Create A records pointing to your Hostinger KVM4 VPS IP:
- `app.yourdomain.com` -> VPS IP (Next.js frontend)
- `api.yourdomain.com` -> VPS IP (NestJS API)

### 2. Create the Stack in Coolify
1. Open Coolify -> **Projects** -> select/create your project & environment.
2. Click **+ New** -> **Private/Public Repository (with GitHub App / Deploy Key)**.
3. Select this repository and branch (`main`).
4. Set **Build Pack** to **Docker Compose**.
5. Set **Docker Compose Location** to `/docker-compose.prod.yml`.

### 3. Configure Environment Variables in Coolify
Add these environment variables in the Coolify service settings:

```env
POSTGRES_USER=examprep
POSTGRES_PASSWORD=<strong-random-password>
POSTGRES_DB=examprep
DATABASE_URL=postgresql://examprep:<strong-random-password>@postgres:5432/examprep?schema=public
REDIS_URL=redis://redis:6379

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_JWT_SECRET=<your-jwt-secret>

CORS_ORIGIN=https://app.yourdomain.com
NEXT_PUBLIC_SITE_URL=https://app.yourdomain.com
NEXT_PUBLIC_API_URL=https://api.yourdomain.com/api/v1
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>

S3_ENDPOINT=
S3_REGION=auto
S3_BUCKET=examprep-assets
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
```

> **Note:** `NEXT_PUBLIC_*` variables are baked in at build time by `apps/web/Dockerfile`. Make sure **Is Build Variable** is enabled for them in Coolify.

### 4. Attach Domains in Coolify
In the Coolify Compose stack UI:
- **`web`** service -> Domain: `https://app.yourdomain.com` (port `3000`)
- **`api`** service -> Domain: `https://api.yourdomain.com` (port `4000`)
- Leave `postgres`, `redis`, and `worker` internal (no public domain/ports).

### 5. Deploy & Run Migrations
1. Click **Deploy** in Coolify.
2. After the first deploy succeeds, open the Coolify **Terminal** for the `api` container (or SSH into the VPS) and run Prisma migrations:
   ```sh
   pnpm --filter @examprep/database prisma migrate deploy
   ```
   *(Optional)* Seed initial data if needed:
   ```sh
   pnpm --filter @examprep/database db:seed
   ```
