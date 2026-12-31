FROM node:24-slim

WORKDIR /app
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/chromium

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
COPY prisma ./prisma/
RUN npm ci --omit=dev && npx prisma generate

# Chromium sans affichage, pour les PDF ; sa version suit playwright-core.
RUN npx playwright-core install --with-deps --only-shell chromium && rm -rf /var/lib/apt/lists/*

COPY . .

EXPOSE 5000

CMD ["npm", "start"]
