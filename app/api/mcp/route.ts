import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    throw new Error("Marketplace database connection is not configured.");
  }

  // This client uses the public key only. RLS limits results to active services.
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function createMarketplaceMcpServer() {
  const server = new McpServer({
    name: "boi-achiver-marketplace",
    version: "0.1.0",
  });

  server.registerTool(
    "marketplace_status",
    {
      description: "Check whether the Boi Achiver Marketplace database is reachable and whether ordering is enabled. Does not expose customer data.",
      inputSchema: {},
    },
    async () => {
      try {
        const supabase = getPublicSupabaseClient();
        const { error } = await supabase
          .from("services")
          .select("id", { head: true, count: "exact" })
          .limit(1);

        if (error) throw error;

        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              status: "online",
              database: "connected",
              orderingEnabled: process.env.NEW_ORDER_ENABLED === "true",
              currency: process.env.PLATFORM_CURRENCY || "NGN",
            }),
          }],
        };
      } catch {
        return {
          content: [{
            type: "text",
            text: JSON.stringify({
              status: "degraded",
              database: "unavailable",
              orderingEnabled: false,
            }),
          }],
          isError: true,
        };
      }
    },
  );

  server.registerTool(
    "search_services",
    {
      description: "Search publicly available, active SMS verification services by service name and/or two-letter country code. Returns prices in Nigerian kobo. Only active rows permitted by Supabase RLS are visible.",
      inputSchema: {
        query: z.string().trim().max(80).optional(),
        countryCode: z.string().trim().length(2).regex(/^[A-Za-z]{2}$/).optional(),
        limit: z.number().int().min(1).max(50).default(20),
      },
    },
    async ({ query, countryCode, limit }) => {
      try {
        const supabase = getPublicSupabaseClient();
        let request = supabase
          .from("services")
          .select("id, name, country_code, price_kobo")
          .eq("is_active", true)
          .order("name", { ascending: true })
          .limit(limit);

        if (query) request = request.ilike("name", `%${query.replace(/[,%()]/g, " ")}%`);
        if (countryCode) request = request.eq("country_code", countryCode.toUpperCase());

        const { data, error } = await request;
        if (error) throw error;

        const services = (data ?? []).map((service) => ({
          id: service.id,
          name: service.name,
          countryCode: service.country_code,
          priceKobo: service.price_kobo,
          priceNaira: Number(service.price_kobo) / 100,
          currency: "NGN",
        }));

        return {
          content: [{
            type: "text",
            text: JSON.stringify({ count: services.length, services }),
          }],
        };
      } catch {
        return {
          content: [{ type: "text", text: "Service search is temporarily unavailable." }],
          isError: true,
        };
      }
    },
  );

  return server;
}

async function handleMcpRequest(request: Request): Promise<Response> {
  const server = createMarketplaceMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } catch {
    await transport.close().catch(() => undefined);
    await server.close().catch(() => undefined);
    return Response.json({ error: "MCP request failed." }, { status: 500 });
  }
}

export { handleMcpRequest as GET, handleMcpRequest as POST, handleMcpRequest as DELETE };
