# Pinned by digest for reproducible images; update the tag and digest together (docker buildx imagetools inspect node:24-alpine).
ARG NODE=node:24-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53

# Build: the page (Vite: src/ TypeScript + the legacy js/ bundle) into dist/.
FROM ${NODE} AS build
WORKDIR /src
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY combat-arena-3d.html index.html vite.config.mts tsconfig.json ./
COPY src ./src
COPY tools/vite ./tools/vite
COPY js ./js
# the simulation's TypeScript half, run by Node as is (type stripping)
COPY src/package.json ./src/package.json
COPY src/sim ./src/sim
COPY assets ./assets
COPY tests/suite*.js ./tests/
RUN npx tsc -p tsconfig.json && npx vite build

# Run: the ESM server, the engine's sources (server/engine.mjs builds its simulation from js/), and the built page.
FROM ${NODE}
LABEL org.opencontainers.image.source="https://github.com/aleixribera/3d-souls-low"
LABEL org.opencontainers.image.description="Combat Arena 3D with one public co-op lobby"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force
COPY --from=build /src/dist ./dist
COPY js ./js
COPY replays ./replays
COPY server ./server
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "server/index.mjs"]
