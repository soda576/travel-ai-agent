import { corsHeaders } from "../_shared/cors.ts";

const AMAP_BASE = "https://restapi.amap.com/v3";

type ProxyKind = "geocode" | "route" | "weather" | "nearby";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const withKey = (path: string, params: URLSearchParams) => {
  const key = Deno.env.get("AMAP_WEB_SERVICE_KEY");
  if (!key) throw new Error("AMAP_WEB_SERVICE_KEY is not configured");
  params.set("key", key);
  return `${AMAP_BASE}${path}?${params.toString()}`;
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(request.url);
    const kind = url.searchParams.get("kind") as ProxyKind | null;
    let target = "";

    if (kind === "geocode") {
      target = withKey("/geocode/geo", new URLSearchParams({
        address: url.searchParams.get("address") ?? "",
        city: url.searchParams.get("city") ?? "北京",
      }));
    } else if (kind === "route") {
      const mode = url.searchParams.get("mode") ?? "transit";
      const path = mode === "driving" || mode === "taxi" ? "/direction/driving" : mode === "walking" ? "/direction/walking" : "/direction/transit/integrated";
      target = withKey(path, new URLSearchParams({
        origin: url.searchParams.get("origin") ?? "",
        destination: url.searchParams.get("destination") ?? "",
        city: url.searchParams.get("city") ?? "北京",
        strategy: url.searchParams.get("strategy") ?? "0",
      }));
    } else if (kind === "weather") {
      target = withKey("/weather/weatherInfo", new URLSearchParams({
        city: url.searchParams.get("adcode") ?? "110000",
        extensions: url.searchParams.get("extensions") ?? "base",
      }));
    } else if (kind === "nearby") {
      target = withKey("/place/around", new URLSearchParams({
        location: url.searchParams.get("location") ?? "",
        keywords: url.searchParams.get("keywords") ?? "",
        types: url.searchParams.get("types") ?? "",
        radius: url.searchParams.get("radius") ?? "3000",
        offset: url.searchParams.get("offset") ?? "10",
        page: url.searchParams.get("page") ?? "1",
      }));
    } else {
      return json({ error: "Unsupported amap proxy kind" }, 400);
    }

    const response = await fetch(target);
    const body = await response.json();
    return json(body, response.ok ? 200 : response.status);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Amap proxy failed" }, 500);
  }
});
