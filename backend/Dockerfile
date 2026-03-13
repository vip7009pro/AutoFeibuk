FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
COPY backend/package.json ./backend/package.json
RUN npm i --omit=dev

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY backend/package.json ./backend/package.json
RUN npm i
COPY backend ./backend
WORKDIR /app/backend
RUN npm run prisma:generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/backend/package.json ./backend/package.json
EXPOSE 4000
CMD ["node", "backend/dist/index.js"]
