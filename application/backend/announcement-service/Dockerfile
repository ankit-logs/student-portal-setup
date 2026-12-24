# Build from application/backend:  docker build -f announcement-service/Dockerfile .
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY announcement-service ./announcement-service
USER node
EXPOSE 3000
CMD ["node", "announcement-service/index.js"]
