import { NextResponse } from 'next/server'
import crypto from 'crypto'

export async function POST(request: Request) {
  try {
    const rawBody = await request.text()
    const signature = request.headers.get('x-paystack-signature')

    const secretKey = process.env.PAYSTACK_SECRET_KEY || ''
    
    // Verify signature to ensure webhook is authentic from Paystack
    const hash = crypto
      .createHmac('sha512', secretKey)
      .update(rawBody)
      .digest('hex')

    if (hash !== signature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
    }

    const event = JSON.parse(rawBody)

    // Handle successful charge / deposit
    if (event.event === 'charge.success') {
      const data = event.data
      const email = data.customer.email
      const amountKobo = data.amount // amount in kobo
      const reference = data.reference

      // TODO: Connect to Supabase to credit user wallet idempotently using payment_events table
      console.log(`Verified Paystack payment of ₦${amountKobo / 100} for ${email} [Ref: ${reference}]`)
    }

    return NextResponse.json({ received: true }, { status: 200 })
  } catch (error: any) {
    console.error('Paystack webhook error:', error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
