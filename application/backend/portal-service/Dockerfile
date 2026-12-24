FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js ./
COPY api ./api
COPY lib ./lib
USER node
EXPOSE 3000
CMD ["node", "server.js"]
