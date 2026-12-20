FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/shared-s2s/package.json ./packages/shared-s2s/
COPY backend/payment/package.json ./backend/payment/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/shared-s2s --workspace=@cinema/payment --omit=dev

COPY packages/shared ./packages/shared
COPY packages/shared-s2s ./packages/shared-s2s
COPY backend/payment ./backend/payment
COPY docs/openapi/payment.openapi.yaml ./docs/openapi/payment.openapi.yaml

WORKDIR /app/backend/payment
EXPOSE 4001

CMD ["sh", "-c", "npm run db:migrate && npm start"]
