FROM node:18-alpine AS builder
WORKDIR /app
COPY . .
RUN npm install
RUN npm run db:generate --workspace=@packages/database
RUN npx turbo run build --filter=sync-worker...

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/sync-worker ./apps/sync-worker

WORKDIR /app/apps/sync-worker
CMD ["node", "dist/index.js"]
