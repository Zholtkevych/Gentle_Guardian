FROM node:20-alpine AS base
WORKDIR /app
RUN npm install -g turbo

FROM base AS pruner
COPY . .
RUN turbo prune --scope=@gentle-guardian/report-service --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
COPY --from=pruner /app/out/package-lock.json ./package-lock.json
RUN npm ci
COPY --from=pruner /app/out/full/ .
RUN npx turbo run build --filter=@gentle-guardian/report-service
RUN cd services/report-service && npx prisma generate

FROM node:20-alpine AS runner
WORKDIR /app
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nodejs
COPY --from=builder --chown=nodejs:nodejs /app/services/report-service/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/services/report-service/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/services/report-service/prisma ./prisma
USER nodejs
EXPOSE 3004
CMD ["node", "dist/server.js"]
