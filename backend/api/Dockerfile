FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/shared-s2s/package.json ./packages/shared-s2s/
COPY backend/api/package.json ./backend/api/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/shared-s2s --workspace=@cinema/api --omit=dev

COPY packages/shared ./packages/shared
COPY packages/shared-s2s ./packages/shared-s2s
COPY db ./db
COPY backend/api ./backend/api

WORKDIR /app/backend/api
EXPOSE 4000

CMD ["sh", "-c", "npm run db:migrate && npm start"]
