# Node 22, a mesma versão da bancada e do CI.
FROM node:22-slim AS construcao
WORKDIR /app
# Ferramentas só para compilar o driver SQLite caso não exista binário pronto.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-slim AS execucao
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    DATABASE_PATH=data/app.db
COPY --from=construcao --chown=node:node /app/package.json ./package.json
COPY --from=construcao --chown=node:node /app/node_modules ./node_modules
COPY --from=construcao --chown=node:node /app/.next ./.next
COPY --from=construcao --chown=node:node /app/next.config.mjs ./next.config.mjs
COPY --from=construcao --chown=node:node /app/src/db/migrations ./src/db/migrations
RUN mkdir -p data public && chown node:node data
USER node
VOLUME ["/app/data"]
EXPOSE 3000
# Sem banco no volume, o app cria, migra e semeia os dados de demonstração ao receber a primeira requisição.
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
