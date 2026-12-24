# Build from application/backend:  docker build -f registration-service/Dockerfile .
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev
COPY shared ./shared
COPY registration-service ./registration-service
USER node
EXPOSE 3000
CMD ["node", "registration-service/index.js"]
