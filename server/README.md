# Credexa API

Node.js + Express API backed by Supabase Auth and Postgres. Amounts are stored as integer paise. Never expose the Supabase service-role key in browser code or commit a real .env file.

## Setup
1. Create a Supabase project.
2. In the Supabase SQL editor, run `supabase/migrations/202611270001_credexa_schema.sql`.
3. Copy `.env.example` to `.env` and fill in the project URL, anon key, service-role key, and strong demo passwords (12+ chars).
4. From this folder run `npm install`, then `npm run seed:demo`, then `npm run dev`.
5. API health check: `http://localhost:4000/api/health`.

## Demo accounts
The seed script creates two confirmed Supabase Auth users and corresponding profiles/business/invoices:
- `borrower.demo@credexa.test` — borrower role
- `financier.demo@credexa.test` — financier role

Passwords are configured only in your private server environment. The application does not ship a universal password. The frontend's demo button calls `POST /api/demo/login` with a role and receives a real Supabase session.

## API
- `POST /api/demo/login` { role: borrower | financier }
- `GET /api/me` (Bearer access token)
- `GET /api/dashboard?role=borrower|financier` (Bearer access token)
- `POST /api/invoices` (Bearer access token; amount in paise)
- `POST /api/investments` (Bearer access token; amount in paise; atomic DB RPC)

## Current boundaries
The seeded records and wallet ledger are demo-only. The API does not connect to GSTN, buyer confirmation, KYC/AML, a bank, payment gateway, stablecoin, Polygon contract or legal factoring workflow. The frontend prototype still includes local-only screens/actions; the new API/auth/database foundation is not yet a production-ready lending platform. Apply storage object policies, audit controls, rate limits, validation, monitoring, secrets management, legal review and end-to-end tests before public deployment.