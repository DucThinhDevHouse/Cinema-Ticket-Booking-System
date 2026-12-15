FROM node:22-alpine AS builder

WORKDIR /app
ARG VITE_API_BASE_URL=http://localhost:4000/api/v1
ARG VITE_PAYMENT_API_URL=http://localhost:4001
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_PAYMENT_API_URL=$VITE_PAYMENT_API_URL

COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/web/package.json ./apps/web/

RUN npm install --workspace=@cinema/shared --workspace=@cinema/web

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

RUN npm run build --workspace=@cinema/web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
