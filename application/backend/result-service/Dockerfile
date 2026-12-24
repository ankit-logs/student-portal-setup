# Build from application/backend:  docker build -f result-service/Dockerfile .
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY result-service ./result-service
USER node
EXPOSE 3000
CMD ["node", "result-service/index.js"]
