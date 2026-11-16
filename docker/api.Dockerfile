FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json tsconfig.json eslint.config.js vitest.config.ts ./
COPY packages ./packages
COPY apps ./apps
COPY contracts ./contracts
RUN npm ci
RUN npm run db:generate && npm run build
ENV NODE_ENV=production
EXPOSE 3001 3002 50051
