# UdhaarBook — Personal Money Ledger

## Overview

A full-stack personal money tracking app (digital khata/ledger). Tracks money given to and received from people, with running balances, due date tracking, and downloadable PDF statements.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/udhaar-book) — served at `/`
- **Backend**: Express 5 (artifacts/api-server) — served at `/api`
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **PDF generation**: pdfkit
- **Build**: esbuild (CJS bundle)

## Features

- Dashboard with summary stats (total given, received, pending, overdue)
- Person management (add, edit, soft delete/archive)
- Transaction tracking (given/received, payment method, due dates)
- Running balance per person calculated from all transactions
- Due date status: Overdue, Due Soon
- Mark as Settled
- Download PDF statement per person
- Search by name on dashboard

## Database Schema

- `persons`: id, name, mobile, balance, status (active/settled), is_archived, created_at
- `transactions`: id, person_id, amount, type (given/received), payment_method, transaction_date, due_date, status (pending/completed), note, created_at

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## API Routes

- `GET /api/persons` — list active persons (sorted by balance desc)
- `GET /api/persons/:id` — person + transactions
- `POST /api/persons` — create person
- `PUT /api/persons/:id` — update person
- `DELETE /api/persons/:id` — soft delete (archive)
- `POST /api/persons/:id/settle` — mark settled
- `POST /api/transactions` — add transaction
- `PUT /api/transactions/:id` — update transaction
- `DELETE /api/transactions/:id` — delete transaction
- `GET /api/persons/:id/pdf` — download PDF statement
- `GET /api/dashboard/summary` — dashboard totals

## Business Logic Notes

- Balance recalculated from ALL transactions on every create/update/delete (never incremental)
- If balance == 0 → status = "settled", else "active"
- Running balance sorts by transaction_date ascending
- pdfkit is externalized from the esbuild bundle (uses dynamic CJS requires internally)
- orval zod config: schemas option removed to avoid duplicate exports between generated/api.ts and generated/types/

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
