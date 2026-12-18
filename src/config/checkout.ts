/**
 * Checkout configuration hook.
 *
 * No live payment calls are made by the MVP. To enable Pro checkout later, set ONE of:
 *   VITE_LEMONSQUEEZY_CHECKOUT_URL=https://<store>.lemonsqueezy.com/buy/<variant-id>
 *   VITE_STRIPE_PAYMENT_LINK=https://buy.stripe.com/<link-id>
 * When neither is set, the Pro CTA falls back to the local waitlist.
 */
export type CheckoutProvider = 'lemonsqueezy' | 'stripe' | 'waitlist'

export interface CheckoutConfig {
  provider: CheckoutProvider
  url: string | null
  proPriceMonthlyUsd: number
}

const env = (import.meta.env ?? {}) as Record<string, string | undefined>
const lemon = env.VITE_LEMONSQUEEZY_CHECKOUT_URL?.trim() || ''
const stripe = env.VITE_STRIPE_PAYMENT_LINK?.trim() || ''

export const checkoutConfig: CheckoutConfig = {
  provider: lemon ? 'lemonsqueezy' : stripe ? 'stripe' : 'waitlist',
  url: lemon || stripe || null,
  proPriceMonthlyUsd: 12,
}

export function checkoutProviderLabel(p: CheckoutProvider): string {
  return p === 'lemonsqueezy' ? 'Lemon Squeezy' : p === 'stripe' ? 'Stripe' : 'Waitlist (checkout not configured)'
}
