import { searchInspiration } from "./search.ts";
import { corsHeaders } from "../_shared/cors.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

type SearchBody = {
  query?: string;
  cityId?: string;
  placeName?: string;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = (await request.json().catch(() => ({}))) as SearchBody;
  const query = body.query || body.placeName || "北京周末去哪玩";
  const result = await searchInspiration({
    query,
    placeName: body.placeName,
    serperKey: Deno.env.get("SERPER_API_KEY"),
    serpApiKey: Deno.env.get("SERPAPI_API_KEY") ?? Deno.env.get("SERPAPI_KEY"),
    tavilyApiKey: Deno.env.get("TAVILY_API_KEY"),
  });
  return json(result);
});
