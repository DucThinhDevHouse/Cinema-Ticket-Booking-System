FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY services/api/package.json ./services/api/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/api --omit=dev

COPY packages/shared ./packages/shared
COPY services/api ./services/api

WORKDIR /app/services/api
EXPOSE 4000

CMD ["sh", "-c", "npm run db:migrate && npm start"]
