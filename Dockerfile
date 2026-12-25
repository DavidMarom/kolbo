FROM node:26-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
# What scripts/migrate.ts needs. Neither package has dependencies of its own.
COPY --from=build /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --from=build /app/node_modules/postgres ./node_modules/postgres
COPY scripts/migrate.ts ./scripts/migrate.ts
COPY drizzle ./drizzle
USER node
EXPOSE 3000
# Bring the database up to date, then hand the process over to the server.
CMD ["sh", "-c", "node scripts/migrate.ts && exec node server.js"]
