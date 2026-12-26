FROM node:26-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit

FROM dependencies AS build
COPY tsconfig.json vite.config.ts index.html ./
COPY public public
COPY client client
COPY server server
COPY shared shared
RUN npm run build
RUN npm prune --omit=dev --no-fund --no-audit

FROM node:26-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY --from=build /app/shared shared
COPY --from=build /app/server server
COPY package.json ./
USER node
EXPOSE 3000
CMD ["node", "server/index.ts"]
