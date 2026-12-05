# BOI ACHIVER OTP Marketplace

A Nigerian-naira marketplace foundation for legitimate, provider-authorized SMS verification services.

> **Responsible use:** Only use services for lawful verification workflows you are authorized to use. Bypassing platform safeguards, impersonation, fraud, and bulk account creation are prohibited.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase (PostgreSQL + Auth)
- Paystack (NGN payments)
- Server-side SMS provider adapter
- Vercel deployment

## Status
Initial scaffold. The landing page and health endpoint are included. Live purchases, wallet crediting, and OTP retrieval are disabled until official provider documentation, credentials, pricing/refund rules, payment verification, and abuse safeguards are reviewed.

## Local setup
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local` and configure values.
3. Run `npm install`.
4. Run `npm run dev` and open http://localhost:3000.

## Database
Apply `supabase/migrations/0001_initial_schema.sql` to a new Supabase project after reviewing its RLS policies.

## Read-only MCP endpoint
The development branch adds a Streamable HTTP MCP endpoint at `/api/mcp` with two read-only tools:

- `marketplace_status`: checks database connectivity and reports whether ordering is enabled.
- `search_services`: searches active service names and country codes, returning NGN prices.

The endpoint uses the Supabase publishable key and relies on the existing `services` table RLS policy (`is_active = true`). It does not use the Supabase secret/service-role key and does not expose profiles, wallets, orders, payment events, or OTP contents.

After installing dependencies and configuring the two public Supabase environment variables, run `npm run dev` and connect an MCP client to `http://localhost:3000/api/mcp`. For a hosted MCP client, deploy the branch to a protected preview/hosted environment and use its HTTPS URL. Do not expose a local 127.0.0.1 URL to a cloud client.

Before production use, add request rate limiting, origin/host protections appropriate to the hosting platform, monitoring, and an explicit authentication strategy if any non-public tool is introduced. Keep all write tools disabled until separately reviewed.

## Security
Never commit secrets. Keep Supabase service-role, Paystack secret, and SMS provider keys server-side. Verify Paystack webhook signatures, make payment processing idempotent, enforce server-side authorization and rate limits, and audit wallet/order mutations.

## Provider integration
The provider adapter is deliberately a placeholder. Implement it only from the provider's official API documentation; do not guess endpoints or response formats. Publish clear Terms, Privacy, refund, expiry, and acceptable-use policies before launch.
