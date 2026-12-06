# BOI ACHIVER OTP Marketplace

A Nigerian-naira marketplace foundation for legitimate, provider-authorized SMS verification services.

> **Responsible use:** Only use services for lawful verification workflows you are authorized to use. Bypassing platform safeguards, impersonation, fraud, and bulk account creation are prohibited.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase (PostgreSQL + Auth)
- Flutterwave (planned NGN payments integration; live processing awaits account validation)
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

## Security
Never commit secrets. Keep Supabase service-role, Paystack secret, and SMS provider keys server-side. Verify Flutterwave webhook signatures, make payment processing idempotent, enforce server-side authorization and rate limits, and audit wallet/order mutations.

## Provider integration
The SMS provider adapter is deliberately a placeholder. Implement it only from the provider's official API documentation when received; do not guess endpoints or response formats. Flutterwave live payments also remain disabled until the merchant account is validated and webhook verification plus idempotent payment processing have passed test-mode checks. Publish clear Terms, Privacy, refund, expiry, and acceptable-use policies before launch.
