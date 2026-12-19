FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY backend/notification/package.json ./backend/notification/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/notification --omit=dev

COPY packages/shared ./packages/shared
COPY backend/notification ./backend/notification

WORKDIR /app/backend/notification
EXPOSE 4002

CMD ["sh", "-c", "npm run db:migrate && npm start"]
