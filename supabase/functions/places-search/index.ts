import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const AMAP_BASE = "https://restapi.amap.com/v3";

const cityNameFor = (cityId: string) => ({
  beijing: "北京",
  shanghai: "上海",
  guangzhou: "广州",
  shenzhen: "深圳",
  chengdu: "成都",
  hangzhou: "杭州",
  nanjing: "南京",
  chongqing: "重庆",
  xian: "西安",
}[cityId] ?? cityId);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const supabase = () =>
  createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = new URL(request.url);
    const query = url.searchParams.get("q") ?? "";
    const cityId = url.searchParams.get("cityId") ?? "beijing";
    const client = supabase();

    const { data: curated } = await client
      .from("places")
      .select("*")
      .eq("city_id", cityId)
      .or(`name.ilike.%${query}%,district.ilike.%${query}%,tags.cs.{${query}}`)
      .limit(12);

    const nearbyIds = [...new Set((curated ?? []).flatMap((place) =>
      Array.isArray(place.nearby_place_ids) ? place.nearby_place_ids.filter((id): id is string => typeof id === "string") : [],
    ))];
    const nearbyNames = new Map<string, string>();
    if (nearbyIds.length) {
      const { data: nearbyPlaces } = await client
        .from("places")
        .select("id,name")
        .in("id", nearbyIds);
      for (const place of nearbyPlaces ?? []) {
        if (typeof place.id === "string" && typeof place.name === "string") nearbyNames.set(place.id, place.name);
      }
    }
    const curatedWithNearbyNames = (curated ?? []).map((place) => ({
      ...place,
      nearby_place_names: Array.isArray(place.nearby_place_ids)
        ? place.nearby_place_ids.map((id) => nearbyNames.get(id)).filter((name): name is string => Boolean(name))
        : [],
    }));

    const amapKey = Deno.env.get("AMAP_WEB_SERVICE_KEY");
    let pois: unknown[] = [];
    if (amapKey && query) {
      const params = new URLSearchParams({
        key: amapKey,
        keywords: query,
        city: cityNameFor(cityId),
        citylimit: "true",
        offset: "10",
        page: "1",
      });
      const response = await fetch(`${AMAP_BASE}/place/text?${params.toString()}`);
      const body = await response.json();
      pois = body.pois ?? [];
      for (const poi of pois as Array<{ id?: string; name?: string; address?: string; adname?: string; location?: string; type?: string }>) {
        const [lng, lat] = (poi.location ?? "").split(",").map(Number);
        if (!poi.id || !poi.name) continue;
        await client.from("poi_cache").upsert({
          provider: "amap",
          provider_poi_id: poi.id,
          city_id: cityId,
          name: poi.name,
          address: poi.address,
          district: poi.adname,
          lat,
          lng,
          categories: poi.type ? poi.type.split(";").slice(0, 3) : [],
          tags: [query],
          query,
          raw: poi,
        }, { onConflict: "provider,provider_poi_id" });
      }
    }

    return json({ curated: curatedWithNearbyNames, pois });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "places search failed" }, 500);
  }
});
