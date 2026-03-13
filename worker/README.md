# AutoFeibuk Worker

## Requirements

- Node.js 18+
- Redis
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

3. Generate Prisma client (uses backend schema):

```bash
npm run prisma:generate
```

4. Run worker:

```bash
npm run dev
```
