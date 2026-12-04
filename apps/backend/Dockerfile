FROM node:22-alpine AS dependencies

WORKDIR /workspace

# Install only the backend workspace from the checked-in root lockfile.
COPY package.json package-lock.json ./
COPY apps/backend/package.json ./apps/backend/package.json
COPY apps/frontend/package.json ./apps/frontend/package.json
RUN npm ci --workspace apps/backend --include-workspace-root=false

COPY apps/backend/prisma ./apps/backend/prisma
RUN npm exec --workspace apps/backend -- prisma generate --schema=prisma/schema.prisma
RUN npm prune --workspace apps/backend --omit=dev --include-workspace-root=false

FROM node:22-alpine AS runtime

ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app

COPY --from=dependencies --chown=node:node /workspace/node_modules ./node_modules
COPY --chown=node:node apps/backend/package.json ./package.json
COPY --chown=node:node apps/backend/src ./src
COPY --chown=node:node apps/backend/prisma ./prisma

USER node

EXPOSE 3000
CMD ["node", "src/Server.js"]
