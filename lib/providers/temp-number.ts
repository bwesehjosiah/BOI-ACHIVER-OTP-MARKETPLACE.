import type { SmsProvider, ProviderService, CreateProviderOrderInput, ProviderOrder } from "./types";
/** Deliberately unconfigured until official API documentation and authorization are reviewed. */
export class TempNumberProvider implements SmsProvider {
  async listServices(): Promise<ProviderService[]> { throw new Error("SMS provider integration is not configured."); }
  async createOrder(_input: CreateProviderOrderInput): Promise<ProviderOrder> { throw new Error("Ordering is disabled until the provider integration is reviewed."); }
  async getOrder(_providerOrderId: string): Promise<ProviderOrder> { throw new Error("SMS provider integration is not configured."); }
  async cancelOrder(_providerOrderId: string): Promise<void> { throw new Error("SMS provider integration is not configured."); }
}
