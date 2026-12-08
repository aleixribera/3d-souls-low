# Pinned by digest for reproducible images; update the tag and digest together (docker buildx imagetools inspect node:24-alpine).
ARG NODE=node:24-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53

# Build: the page (Vite: src/, the game's modules in src/game) into dist/, and the server's engine factory (engine/).
FROM ${NODE} AS build
WORKDIR /src
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY combat-arena-3d.html alone.html open-world.html index.html vite.config.mts tsconfig.json ./
COPY src ./src
COPY tools/vite ./tools/vite
COPY server/engine-bundle.mjs ./server/
COPY assets ./assets
RUN npx tsc -p tsconfig.json && npx vite build && node server/engine-bundle.mjs engine/engine.mjs

# Run: the ESM server, the built page (dist/), the engine factory beside the server's packages (it imports three), and
# the few game modules the server imports itself.
FROM ${NODE}
LABEL org.opencontainers.image.source="https://github.com/aleixribera/3d-souls-low"
LABEL org.opencontainers.image.description="Combat Arena 3D with one public co-op lobby"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /app
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev && npm cache clean --force
COPY --from=build /src/dist ./dist
COPY src/package.json ./src/
COPY src/game/late.js src/game/net-protocol.js src/game/lobby-host.js src/game/ui-theme.js ./src/game/
# the Open World's co-op worlds run its simulation on the server (server/ow-worlds.mjs imports the TypeScript as is)
COPY src/ow/sim ./src/ow/sim
COPY src/ow/data ./src/ow/data
COPY src/sim/combat ./src/sim/combat
COPY replays ./replays
COPY server ./server
COPY --from=build /src/engine/engine.mjs ./server/engine.built.mjs
COPY --from=build /src/engine/engine.mjs.build ./server/engine.built.mjs.build
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"
CMD ["node", "server/index.mjs"]
