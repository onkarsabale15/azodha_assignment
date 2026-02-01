FROM node:18-alpine AS builder
WORKDIR /app
COPY . .
RUN npm install
RUN npm run db:generate --workspace=@packages/database
RUN npx turbo run build --filter=task-service...

FROM node:18-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Copy necessary files
COPY --from=builder /app/package.json ./
COPY --from=builder /app/package-lock.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/task-service ./apps/task-service

WORKDIR /app/apps/task-service
CMD ["node", "dist/server.js"]
