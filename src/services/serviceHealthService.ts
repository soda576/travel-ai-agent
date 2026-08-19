import type { ServiceHealthSnapshot, ServiceRuntimeStatus } from "./serviceHealthProbeService";

export type ServiceHealthStatus = ServiceRuntimeStatus;

export type ServiceHealthItem = {
  id: string;
  label: string;
  status: ServiceHealthStatus;
  configured: boolean;
  capability: string;
  source: string;
  detail: string;
  nextStep?: string;
};

const env = (key: string) => (import.meta.env as Record<string, string | undefined>)[key];

export const serviceHealthService = {
  getServiceStatuses(snapshot?: ServiceHealthSnapshot): ServiceHealthItem[] {
    const apiBase = env("VITE_API_BASE_URL");
    const amapJs = env("VITE_AMAP_JS_KEY");
    const amapSecurity = env("VITE_AMAP_SECURITY_JS_CODE");
    const llmProvider = env("VITE_LLM_PROVIDER");

    return [
      {
        id: "supabase",
        label: "Supabase 认证与云端数据",
        status: snapshot?.supabase.status ?? (env("VITE_SUPABASE_URL") && env("VITE_SUPABASE_ANON_KEY") ? "checking" : "not_configured"),
        configured: Boolean(env("VITE_SUPABASE_URL") && env("VITE_SUPABASE_ANON_KEY")),
        capability: "登录、收藏、足迹、照片和计划云端同步",
        source: "supabase",
        detail: snapshot?.supabase.detail ?? "正在检查 Supabase 运行状态。",
        nextStep: snapshot?.supabase.status === "not_configured" ? "配置公开 Supabase URL 和 anon key。" : undefined,
      },
      {
        id: "amap-web-service",
        label: "高德 Web 服务代理",
        status: snapshot?.functions.status ?? (apiBase ? "checking" : "not_configured"),
        configured: Boolean(apiBase),
        capability: "POI、地理编码、路线和天气代理",
        source: "amap-proxy",
        detail: snapshot?.functions.detail ?? "正在检查 Functions 网关。",
        nextStep: apiBase ? undefined : "部署 Functions 网关并配置公开 API base。",
      },
      {
        id: "amap-js",
        label: "高德 JS 地图",
        status: amapJs && amapSecurity ? "checking" : "not_configured",
        configured: Boolean(amapJs && amapSecurity),
        capability: "真实地图底图渲染",
        source: amapJs && amapSecurity ? "amap-js" : "static-route-card",
        detail: amapJs && amapSecurity ? "已配置；浏览器脚本加载状态会在地图页面显示。" : "未配置高德 JS Key (使用静态路线卡片)",
        nextStep: amapJs && amapSecurity ? undefined : "配置 VITE_AMAP_JS_KEY 和 VITE_AMAP_SECURITY_JS_CODE。",
      },
      {
        id: "llm",
        label: "LLM 结构化攻略",
        status: apiBase && llmProvider ? (snapshot?.functions.status ?? "checking") : "not_configured",
        configured: Boolean(apiBase && llmProvider),
        capability: "结构化 AI 攻略、偏好总结和来源提示",
        source: apiBase && llmProvider ? "llm-proxy" : "rules",
        detail: apiBase && llmProvider ? (snapshot?.functions.detail ?? "正在检查 LLM Proxy 所在网关。") : "使用本地 Deterministic Rules 引擎",
        nextStep: apiBase && llmProvider ? undefined : "配置 VITE_LLM_PROVIDER 和后端 LLM secret。",
      },
      {
        id: "osm",
        label: "OpenStreetMap 开放 POI 索引",
        status: "reachable",
        configured: true,
        capability: "全量公开 POI 候选搜索",
        source: "osm",
        detail: "已加载 24,227 条 OSM POI 候选数据",
      },
    ];
  },
};
