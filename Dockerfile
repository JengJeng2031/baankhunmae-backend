# Nest + Prisma (production-style image)
FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build
RUN mkdir -p uploads

ENV NODE_ENV=production
EXPOSE 3001

# Migrate then start — fresh DB applies migrations automatically
CMD ["sh", "-c", "npm run db:migrate:deploy && npm run start:prod"]
