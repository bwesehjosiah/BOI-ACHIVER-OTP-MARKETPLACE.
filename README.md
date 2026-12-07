# BOI ACHIVER OTP Marketplace

A Nigerian-naira marketplace foundation for legitimate, provider-authorized SMS verification services.

> **Responsible use:** Only use services for lawful verification workflows you are authorized to use. Bypassing platform safeguards, impersonation, fraud, and bulk account creation are prohibited.

## Stack
- Next.js App Router + TypeScript
- Tailwind CSS
- Supabase (PostgreSQL + Auth)
- Flutterwave (NGN wallet funding; live processing remains subject to merchant validation and webhook checks)
- Temp Number USA Reseller API (server-to-server, NGN provider wallet)
- Vercel deployment

## Temp Number reseller integration
The backend adapter uses the official `https://tempnumber.ng/api/v1` API:
- `GET /prices` supplies the live USA catalogue.
- `POST /rent` provisions a USA short-term number using a stable idempotency key.
- `POST /status` retrieves SMS status.
- `POST /cancel` requests cancellation and confirms refund status.
- `GET /balance` and `GET /rentals` are available to server-side operations.

The marketplace applies a 20% retail markup to the provider's live NGN price. Wallet funds are reserved before provisioning, finalized only after a confirmed provider order, and released on a confirmed rejection. Confirmed provider refunds are credited to the customer's marketplace wallet exactly once.

**Launch gate:** Temp Number's terms prohibit resale without an authorized reseller agreement. Keep `TEMP_NUMBER_RESELLING_AUTHORIZED=false` until the provider confirms authorization in writing. Keep `NEW_ORDER_ENABLED=false` until the provider key, Supabase secret key, wallet funding verification, migrations, and abuse controls have been tested.

## Required server environment
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server only; never expose with a `NEXT_PUBLIC_` prefix)
- `TEMP_NUMBER_API_BASE_URL=https://tempnumber.ng/api/v1`
- `TEMP_NUMBER_API_KEY` (server only)
- `TEMP_NUMBER_RESELLING_AUTHORIZED=false` until written approval
- `NEW_ORDER_ENABLED=false` until end-to-end testing is complete

Never commit secrets. Never send provider API keys to the browser. The API is USA short-term only; it does not expose global, long-term, dedicated-number or email products.

## Database
Apply the migrations in `supabase/migrations` to the linked Supabase project after reviewing the RLS policies. The Temp Number order reservation and settlement functions are restricted to the server-side service role.

## Local setup
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local` and configure server-only values.
3. Run `npm install`.
4. Run `npm run dev` and open http://localhost:3000.
