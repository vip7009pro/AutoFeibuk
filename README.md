# AutoFeibuk

Monorepo:

- `backend`: API (Express + Prisma + Postgres)
- `worker`: BullMQ workers (scan -> rewrite -> repost)
- `frontend`: React UI

## Local run (mock mode)

1. Start infra:

```bash
docker compose up -d
```

2. Backend:

```bash
npm i
npm --workspace backend run prisma:generate
npm --workspace backend run prisma:migrate
npm --workspace backend run seed
npm --workspace backend run dev
```

3. Worker:

```bash
npm --workspace worker run prisma:generate
npm --workspace worker run dev
```

4. Frontend:

```bash
npm --workspace frontend run dev
```

Frontend: `http://localhost:5173`
Backend: `http://localhost:4000/health`

Seed user:

- email: `admin@example.com`
- password: `admin123`
