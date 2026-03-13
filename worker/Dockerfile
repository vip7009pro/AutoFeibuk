FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
COPY worker/package.json ./worker/package.json
RUN npm i --omit=dev

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY worker/package.json ./worker/package.json
RUN npm i
COPY worker ./worker
COPY backend/prisma ./backend/prisma
WORKDIR /app/worker
RUN npm run prisma:generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/worker/dist ./worker/dist
COPY --from=build /app/worker/package.json ./worker/package.json
CMD ["node", "worker/dist/index.js"]
