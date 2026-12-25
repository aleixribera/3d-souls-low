ARG NODE=node:24-alpine@sha256:06d7adf3e0ef61a13f1d28682726366f97a15aa1888c934d3ecec86c33918b53

FROM ${NODE} AS build
WORKDIR /game
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && node server/pack.ts dist && npm prune --omit=dev

FROM ${NODE}
LABEL org.opencontainers.image.source="https://github.com/aleixribera/3d-souls-low"
LABEL org.opencontainers.image.description="Three Tolls"
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
WORKDIR /game
COPY --from=build /game/package.json ./
COPY --from=build /game/server ./server
COPY --from=build /game/src/sim ./src/sim
COPY --from=build /game/src/net ./src/net
COPY --from=build /game/node_modules ./node_modules
COPY --from=build /game/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server/main.ts"]
