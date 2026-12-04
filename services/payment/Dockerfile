FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/payment/package.json ./services/payment/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/payment --omit=dev

COPY packages/shared ./packages/shared
COPY services/payment ./services/payment

WORKDIR /app/services/payment
EXPOSE 4001

CMD ["sh", "-c", "npm run db:migrate && npm start"]
