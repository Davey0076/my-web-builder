<div align="center">

# 🏗️ Engine — Component-Driven Internal Developer Platform

**A production-ready Turborepo monorepo built on the PERN stack.**
PostgreSQL · Express · React (Next.js) · Node.js

[![pnpm](https://img.shields.io/badge/managed%20with-pnpm-orange?logo=pnpm)](https://pnpm.io)
[![Turborepo](https://img.shields.io/badge/built%20with-Turborepo-EF4444?logo=turborepo)](https://turbo.build)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/ORM-Prisma-2D3748?logo=prisma)](https://www.prisma.io)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Workspace Structure](#workspace-structure)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Response Contract](#response-contract)
- [Database Management](#database-management)
- [Build Pipeline](#build-pipeline)
- [Testing](#testing)
- [Contributing](#contributing)

---

## Overview

Engine is a **Component-Driven Internal Developer Platform** built as a Turborepo monorepo. It provides a shared database layer, a hardened Express REST API with standardized response contracts, and a Next.js frontend — all typed end-to-end with TypeScript and managed as a single pnpm workspace.

Key design principles:
- **Rigid API response envelope** — every endpoint, success or failure, returns the same `{ success, data, error }` shape. This makes automated regression testing (e.g. Playwright) deterministic.
- **Fail-fast startup** — the API refuses to start if required environment variables (e.g. `JWT_SECRET`) are missing.
- **Shared type boundary** — Prisma-generated types are re-exported from `@engine/database` so both the API and frontend consume the same model types without duplicating them.
- **Correct Turborepo caching** — `build` outputs include `dist/` (Express) and `.next/` (Next.js), and `dev` depends on upstream builds completing first.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Turborepo (pnpm)                       │
│                                                             │
│  ┌──────────────┐   ┌──────────────────────────────────┐   │
│  │  apps/web    │   │          apps/api                 │   │
│  │  (Next.js)   │   │  (Express + JWT + Zod)           │   │
│  │  Port 3000   │   │  Port 3001                       │   │
│  └──────┬───────┘   └────────────┬─────────────────────┘   │
│         │                        │                          │
│         └──────────┬─────────────┘                          │
│                    │ workspace:*                             │
│          ┌─────────▼────────────┐                           │
│          │  packages/database   │                           │
│          │  (@engine/database)  │                           │
│          │  Prisma + PostgreSQL │                           │
│          └──────────────────────┘                           │
└─────────────────────────────────────────────────────────────┘
```

---

## Workspace Structure

```
my-turborepo/
├── apps/
│   ├── api/                        # Express REST API
│   │   ├── src/
│   │   │   ├── middleware/
│   │   │   │   └── requireAuth.ts  # JWT auth guard (typed)
│   │   │   ├── routes/
│   │   │   │   └── auth.ts         # /register, /login
│   │   │   ├── types/
│   │   │   │   └── api.ts          # ApiResponse<T> envelope contract
│   │   │   └── server.ts           # Express app entry point
│   │   ├── tsconfig.json
│   │   ├── package.json
│   │   ├── .env                    # gitignored — see .env.example
│   │   └── .env.example
│   │
│   └── web/                        # Next.js frontend (placeholder)
│       └── ...
│
├── packages/
│   ├── database/                   # Shared Prisma layer
│   │   ├── prisma/
│   │   │   ├── schema.prisma       # Single source of truth for DB schema
│   │   │   └── migrations/
│   │   ├── dist/                   # Compiled output (gitignored)
│   │   ├── index.ts                # Prisma singleton + type re-exports
│   │   ├── tsconfig.json
│   │   ├── package.json
│   │   ├── .env                    # gitignored — see .env.example
│   │   └── .env.example
│   │
│   ├── typescript-config/          # Shared tsconfig presets
│   ├── eslint-config/              # Shared ESLint rules
│   └── ui/                         # Shared component library (future)
│
├── turbo.json                      # Turborepo task pipeline
├── pnpm-workspace.yaml             # pnpm workspace definition
├── .npmrc                          # node-linker=hoisted (required for Prisma)
└── package.json                    # Root scripts and devDependencies
```

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | `>= 18` | Required by Next.js 16 |
| pnpm | `>= 9.0.0` | **Do not use npm or yarn** |
| PostgreSQL | `>= 14` | Local or remote instance |
| Git | any | — |

Install pnpm if you don't have it:

```bash
npm install -g pnpm@9
```

---

## Quick Start

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd my-turborepo
```

### 2. Install dependencies

```bash
pnpm install
```

> ⚠️ The `.npmrc` sets `node-linker=hoisted`. This is **required** for Prisma to resolve its generated client correctly across all packages in the pnpm monorepo. Never change this without understanding the implications.

### 3. Configure environment variables

Copy the example files and fill in your values:

```bash
# Database package
cp packages/database/.env.example packages/database/.env

# API app
cp apps/api/.env.example apps/api/.env
```

Edit `packages/database/.env`:
```env
DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/engine_db?schema=public"
```

Edit `apps/api/.env`:
```env
PORT=3001
CORS_ORIGINS=http://localhost:3000
JWT_SECRET=<generate one — see below>
```

Generate a cryptographically secure JWT secret:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Set up the database

```bash
# Build the database package first (required before prisma commands)
pnpm --filter @engine/database build

# Generate the Prisma client
pnpm --filter @engine/database exec prisma generate

# Run migrations (creates your database tables)
pnpm --filter @engine/database exec prisma migrate dev --name init
```

### 5. Start the development server

```bash
pnpm dev
```

This runs all apps in parallel via Turbo:
- **API** → `http://localhost:3001`
- **Web** → `http://localhost:3000`
- **Database package** → `tsc --watch` mode

Verify the API is healthy:
```bash
curl http://localhost:3001/health
# → {"success":true,"data":{"status":"Engine API is running optimally"},"error":null}
```

---

## Environment Variables

### `packages/database/.env`

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string |

### `apps/api/.env`

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `JWT_SECRET` | ✅ | — | Token signing secret. **The API will refuse to start without this.** |
| `PORT` | ❌ | `3001` | Port the Express server listens on |
| `CORS_ORIGINS` | ❌ | `http://localhost:3000` | Comma-separated list of allowed CORS origins |

> **Security rule:** Never commit `.env` files. They are gitignored. Use `.env.example` for documentation only — always with placeholder values, never real credentials.

---

## API Reference

All endpoints are prefixed with `/api`.

### Auth

#### `POST /api/auth/register`

Register a new user account.

**Request body:**
```json
{
  "email": "user@example.com",
  "password": "minimum8chars",
  "firstName": "Jane",
  "lastName": "Doe"
}
```

**Responses:**

| Status | Error Code | Description |
|--------|-----------|-------------|
| `201` | — | User created successfully |
| `409` | `USER_ALREADY_EXISTS` | Email is already registered |
| `422` | `VALIDATION_ERROR` | Request body failed schema validation |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server error |

**201 Response:**
```json
{
  "success": true,
  "data": { "userId": "uuid-string" },
  "error": null
}
```

---

#### `POST /api/auth/login`

Authenticate and receive a JWT.

**Request body:**
```json
{
  "email": "user@example.com",
  "password": "your-password"
}
```

**Responses:**

| Status | Error Code | Description |
|--------|-----------|-------------|
| `200` | — | Login successful |
| `401` | `INVALID_CREDENTIALS` | Email or password is wrong |
| `422` | `VALIDATION_ERROR` | Request body failed schema validation |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server error |

**200 Response:**
```json
{
  "success": true,
  "data": {
    "token": "eyJhbGci...",
    "role": "USER"
  },
  "error": null
}
```

---

#### `GET /health`

Readiness probe. Returns 200 if the API process is up.

```json
{
  "success": true,
  "data": { "status": "Engine API is running optimally" },
  "error": null
}
```

### Protected Routes

Include the JWT in the `Authorization` header for protected routes:

```
Authorization: Bearer <token>
```

---

## Response Contract

Every API response — success **and** failure — conforms to the `ApiResponse<T>` interface defined in `apps/api/src/types/api.ts`:

```typescript
interface ApiResponse<T = null> {
  success: boolean;       // true on success, false on any error
  data: T | null;         // populated on success, null on error
  error: ApiError | null; // null on success, populated on error
}

interface ApiError {
  code: string;    // Machine-readable SCREAMING_SNAKE_CASE — assert on this in tests
  message: string; // Human-readable — for display only, never assert on this
}
```

**Rules for test authors (Playwright, Jest, etc.):**
- ✅ **Always assert** on `response.success`, `response.error.code`, and `response.data` fields.
- ❌ **Never assert** on `response.error.message` — it is for human display and may change.
- ❌ **Never assume** a response shape that doesn't include `success`, `data`, and `error`.

---

## Database Management

The database schema is the **single source of truth** in `packages/database/prisma/schema.prisma`.

### Common Prisma Commands

All Prisma commands must be run from the monorepo root using `--filter`:

```bash
# Create a new migration after changing schema.prisma
pnpm --filter @engine/database exec prisma migrate dev --name <migration-name>

# Apply migrations in production
pnpm --filter @engine/database exec prisma migrate deploy

# Open Prisma Studio (database GUI)
pnpm --filter @engine/database exec prisma studio

# Re-generate the Prisma client after schema changes
pnpm --filter @engine/database exec prisma generate

# Reset the database (⚠️ destroys all data)
pnpm --filter @engine/database exec prisma migrate reset
```

### Adding a New Model

1. Edit `packages/database/prisma/schema.prisma`
2. Run `pnpm --filter @engine/database exec prisma migrate dev --name <name>`
3. Run `pnpm --filter @engine/database build` to recompile the package
4. The new types are automatically available in all consumers via `import { YourModel } from '@engine/database'`

---

## Build Pipeline

The Turbo pipeline is defined in `turbo.json`:

```
build
  └── depends on: ^build (all upstream packages must build first)
  └── outputs: dist/**, .next/**

dev
  └── depends on: ^build (upstream packages compiled before dev servers start)
  └── cache: false, persistent: true
```

### Production Build

```bash
# Build all packages and apps
pnpm build

# Start the API in production mode (after build)
pnpm --filter api start
```

### Individual Package Builds

```bash
pnpm --filter @engine/database build
pnpm --filter api build
pnpm --filter web build
```

---

## Testing

> Playwright regression testing pipeline is being established. The `ApiResponse<T>` contract described above is specifically designed to make test assertions deterministic and resilient.

### Planned test commands (coming soon)

```bash
# Unit tests
pnpm test

# E2E regression suite
pnpm test:e2e

# Type check all packages
pnpm check-types
```

### Writing Playwright API tests

The response contract makes assertions clean and consistent:

```typescript
// ✅ Correct — assert on the envelope and error.code
const response = await request.post('/api/auth/login', { data: { ... } });
const body = await response.json();

expect(response.status()).toBe(401);
expect(body.success).toBe(false);
expect(body.error.code).toBe('INVALID_CREDENTIALS');
expect(body.data).toBeNull();

// ❌ Wrong — never assert on message strings
expect(body.error.message).toBe('Email or password is incorrect.'); // brittle!
```

---

## Contributing

### Commit Convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

| Prefix | Use for |
|--------|---------|
| `feat:` | New features |
| `fix:` | Bug fixes |
| `chore:` | Config, tooling, dependency updates |
| `docs:` | Documentation only |
| `refactor:` | Code changes that neither fix bugs nor add features |
| `test:` | Adding or updating tests |

### Branch Strategy

```
main          ← stable, production-ready
  └── feat/<name>   ← feature branches
  └── fix/<name>    ← bug fix branches
```

### Development Workflow

```bash
git checkout -b feat/your-feature-name
# make changes
pnpm check-types          # TypeScript validation
pnpm lint                 # ESLint
git commit -m "feat: ..."
git push origin feat/your-feature-name
# open Pull Request
```

---

## License

MIT © Engine Contributors
