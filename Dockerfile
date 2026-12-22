FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:26-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The browser never talks to the API directly (BFF), so there are no NEXT_PUBLIC_* values.
# MEDIA_ORIGIN feeds the Content-Security-Policy img-src at build time.
ARG MEDIA_ORIGIN=http://localhost:8000
ENV MEDIA_ORIGIN=$MEDIA_ORIGIN NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3001 HOSTNAME=0.0.0.0
# runtime env: API_URL (internal, e.g. http://api:8000)
COPY --from=build --chown=node /app/.next/standalone ./
COPY --from=build --chown=node /app/.next/static ./.next/static
COPY --from=build --chown=node /app/public ./public
USER node
EXPOSE 3001
CMD ["node", "server.js"]
