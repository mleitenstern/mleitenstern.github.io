# syntax=docker/dockerfile:1

# ---- deps: install node_modules from the lockfile ----------------------------
FROM node:22-alpine AS deps
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# ---- dev: Astro dev server; `docker compose up --watch` syncs edits in -------
FROM deps AS dev
ENV ASTRO_TELEMETRY_DISABLED=1
COPY --chown=node:node . .
EXPOSE 4321
# `astro sync` first writes .astro/content-assets.mjs (the photos used in
# content/). Without it, a fresh container's dev server never picks up photos
# added while it runs, and the page stops rendering at the new photo.
CMD ["sh", "-c", "npx astro sync; exec npm run dev -- --host 0.0.0.0 --port 4321"]

# ---- build: produce the static site in /app/dist -----------------------------
FROM deps AS build
ENV ASTRO_TELEMETRY_DISABLED=1
COPY --chown=node:node . .
RUN npm run build

# ---- prod: serve the static build with nginx ---------------------------------
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
