# Image for gateway, engine and target. Runtime needs only Node built-ins
# (node:sqlite), so no npm packages ship in the final stage.

FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY scripts ./scripts
COPY web ./web
RUN node scripts/build.mjs

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production \
    DATA_DIR=/data \
    STATIC_DIR=/app/dist
COPY server ./server
COPY --from=build /src/dist ./dist
RUN mkdir -p /data && chown node:node /data
# Least privilege: never run the lab as root (spec 5).
USER node
EXPOSE 4100
CMD ["node", "server/gateway.mjs"]
