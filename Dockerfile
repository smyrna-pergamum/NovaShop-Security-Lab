FROM node:24-alpine

WORKDIR /app
ENV NODE_ENV=production
ENV INTERNAL_KEY=local-test-only
ENV DATA_DIR=/app/.sessions
ENV PORT=4100

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

RUN node scripts/build.mjs

EXPOSE 4100

CMD ["node", "scripts/session.mjs"]
