FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/shared-s2s/package.json ./packages/shared-s2s/
COPY services/notification/package.json ./services/notification/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/shared-s2s --workspace=@cinema/notification --omit=dev

COPY packages/shared ./packages/shared
COPY packages/shared-s2s ./packages/shared-s2s
COPY services/notification ./services/notification
COPY docs/openapi/notification.openapi.yaml ./docs/openapi/notification.openapi.yaml

WORKDIR /app/services/notification
EXPOSE 4002

CMD ["npm", "start"]
