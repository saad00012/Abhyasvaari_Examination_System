# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10.6.5 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/configuration/package.json packages/configuration/
COPY packages/database/package.json packages/database/
COPY packages/exam-engine/package.json packages/exam-engine/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/validation/package.json packages/validation/
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @examprep/api...

FROM deps AS build
COPY packages/configuration packages/configuration
COPY packages/database packages/database
COPY packages/exam-engine packages/exam-engine
COPY packages/shared-types packages/shared-types
COPY packages/validation packages/validation
COPY apps/api apps/api
RUN pnpm --filter @examprep/database db:generate
RUN pnpm --filter @examprep/api... build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/api ./apps/api
EXPOSE 4000
CMD ["node", "apps/api/dist/main.js"]
