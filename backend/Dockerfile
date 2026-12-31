FROM node:24-slim

WORKDIR /app
ENV NODE_ENV=production PLAYWRIGHT_BROWSERS_PATH=/opt/chromium

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --omit=dev && npx prisma generate

# Chromium sans affichage, pour les PDF ; sa version suit playwright-core.
RUN npx playwright-core install --with-deps --only-shell chromium && rm -rf /var/lib/apt/lists/*

COPY . .

# Le code appartient à l'administrateur : l'API peut le lire, pas le changer.
USER node
ENV HOME=/tmp
EXPOSE 5000

CMD ["sh", "-c", "node scripts/migrate.js && exec node src/server.ts"]
