export type ServiceRuntimeStatus = "not_configured" | "checking" | "reachable" | "degraded" | "unreachable";

export type ServiceProbeResult = {
  configured: boolean;
  status: ServiceRuntimeStatus;
  authenticated: boolean;
  detail: string;
};

export type ServiceHealthSnapshot = {
  checkedAt: string;
  supabase: ServiceProbeResult;
  functions: ServiceProbeResult;
};

export type ServiceHealthProbeConfig = {
  supabaseUrl?: string;
  anonKey?: string;
  functionsBaseUrl?: string;
  authenticated?: boolean;
};

const runtimeConfig = (): ServiceHealthProbeConfig => ({
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  functionsBaseUrl: import.meta.env.VITE_API_BASE_URL as string | undefined,
});

const isSuccessful = (response: Response) => response.status >= 200 && response.status < 300;

const unavailable = (configured: boolean, authenticated: boolean, detail: string): ServiceProbeResult => ({
  configured,
  authenticated,
  status: configured ? "unreachable" : "not_configured",
  detail,
});

export const probeServiceHealth = async (
  fetchImpl: typeof fetch = fetch.bind(globalThis),
  timeoutMs = 8_000,
  suppliedConfig: ServiceHealthProbeConfig = runtimeConfig(),
): Promise<ServiceHealthSnapshot> => {
  const supabaseUrl = suppliedConfig.supabaseUrl?.trim().replace(/\/$/, "");
  const anonKey = suppliedConfig.anonKey?.trim();
  const functionsBaseUrl = suppliedConfig.functionsBaseUrl?.trim().replace(/\/$/, "")
    || (supabaseUrl ? `${supabaseUrl}/functions/v1` : undefined);
  const authenticated = suppliedConfig.authenticated === true;
  const supabaseConfigured = Boolean(supabaseUrl && anonKey);
  const functionsConfigured = Boolean(functionsBaseUrl && anonKey);
  const checkedAt = new Date().toISOString();

  if (!supabaseConfigured && !functionsConfigured) {
    return {
      checkedAt,
      supabase: unavailable(false, authenticated, "未配置公开 Supabase 运行时连接。"),
      functions: unavailable(false, authenticated, "未配置公开 Functions 网关。"),
    };
  }

  const headers: Record<string, string> = anonKey ? { apikey: anonKey, Authorization: `Bearer ${anonKey}` } : {};
  const request = (url: string) => fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
  const authProbe = supabaseConfigured
    ? request(`${supabaseUrl}/auth/v1/health`)
    : Promise.resolve(undefined);
  const restProbe = supabaseConfigured
    ? request(`${supabaseUrl}/rest/v1/places?select=id&limit=0`)
    : Promise.resolve(undefined);
  const functionsProbe = functionsConfigured
    ? request(`${functionsBaseUrl}/places-search?q=%E6%95%85%E5%AE%AB&cityId=beijing`)
      .catch(() => request(`${functionsBaseUrl}/places-search?q=%E6%95%85%E5%AE%AB&cityId=beijing`))
    : Promise.resolve(undefined);
  const [auth, rest, functions] = await Promise.allSettled([authProbe, restProbe, functionsProbe]);

  const supabase = !supabaseConfigured
    ? unavailable(false, authenticated, "未配置公开 Supabase 运行时连接。")
    : auth.status === "rejected" || rest.status === "rejected"
      ? unavailable(true, authenticated, "Supabase 健康探测超时或无法连接。")
      : isSuccessful(auth.value!) && isSuccessful(rest.value!)
        ? { configured: true, authenticated, status: "reachable" as const, detail: authenticated ? "Auth 与云端数据探测成功，当前账户已登录。" : "Auth 与云端数据探测成功，当前为游客会话。" }
        : { configured: true, authenticated, status: "degraded" as const, detail: "Supabase 已配置，但 Auth 或云端数据探测未完全通过。" };

  const functionResult = !functionsConfigured
    ? unavailable(false, authenticated, "未配置公开 Functions 网关。")
    : functions.status === "rejected"
      ? unavailable(true, authenticated, "Functions 健康探测超时或无法连接。")
      : isSuccessful(functions.value!)
        ? { configured: true, authenticated, status: "reachable" as const, detail: "公开 Functions 网关探测成功。" }
        : { configured: true, authenticated, status: "degraded" as const, detail: "Functions 网关已配置，但探测返回异常状态。" };

  return { checkedAt, supabase, functions: functionResult };
};
