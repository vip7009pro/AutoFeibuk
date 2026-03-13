# AutoFeibuk Backend

## Requirements

- Node.js 18+
- PostgreSQL

## Setup

1. Copy env:

```bash
cp .env.example .env
```

2. Install deps:

```bash
npm i
```

3. Generate Prisma client + migrate:

```bash
npm run prisma:generate
npm run prisma:migrate
npm run seed
```

4. Run dev server:

```bash
npm run dev
```

API base: `http://localhost:4000/api`
