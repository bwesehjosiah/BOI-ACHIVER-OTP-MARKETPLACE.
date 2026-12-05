export type ProviderService = { id: string; name: string; countryCode: string; currency: "NGN"; priceKobo: number; available: boolean; };
export type CreateProviderOrderInput = { serviceId: string; countryCode: string; idempotencyKey: string; };
export type ProviderOrder = { providerOrderId: string; status: "pending" | "received" | "expired" | "cancelled"; expiresAt: string; };
export interface SmsProvider {
  listServices(): Promise<ProviderService[]>;
  createOrder(input: CreateProviderOrderInput): Promise<ProviderOrder>;
  getOrder(providerOrderId: string): Promise<ProviderOrder>;
  cancelOrder(providerOrderId: string): Promise<void>;
}
