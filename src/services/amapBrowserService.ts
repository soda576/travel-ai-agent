export type AMapInstance = {
  addControl(control: unknown): void;
  destroy(): void;
  setCenter?(position: [number, number]): void;
  setZoom?(zoom: number): void;
  setFitView?(markers: AMapMarker[]): void;
};

export type AMapMarkerLabel = {
  content: string;
  direction?: "top" | "right" | "bottom" | "left" | "center";
  offset?: [number, number];
};

export type AMapMarkerOptions = {
  map?: AMapInstance;
  position: [number, number];
  title?: string;
  content?: HTMLElement | string;
  label?: AMapMarkerLabel;
  zIndex?: number;
  extData?: unknown;
};

export type AMapMarker = {
  setMap(map: AMapInstance | null): void;
  on?(event: string, handler: () => void): void;
  setContent?(content: HTMLElement | string): void;
  setLabel?(label: AMapMarkerLabel | null): void;
  setzIndex?(zIndex: number): void;
  getExtData?(): unknown;
};

export type AMapRouteSearch = {
  search(origin: [number, number], destination: [number, number]): void;
  clear?(): void;
};

export type AMapApi = {
  Map: new (container: HTMLDivElement, options: Record<string, unknown>) => AMapInstance;
  Marker: new (options: AMapMarkerOptions) => AMapMarker;
  Scale: new () => unknown;
  ToolBar: new (options?: Record<string, unknown>) => unknown;
  Driving: new (options: Record<string, unknown>) => AMapRouteSearch;
  Transfer: new (options: Record<string, unknown>) => AMapRouteSearch;
  Walking: new (options: Record<string, unknown>) => AMapRouteSearch;
  plugin(names: string[], callback: () => void): void;
};

declare global {
  interface Window {
    AMap?: AMapApi;
    _AMapSecurityConfig?: { securityJsCode?: string; serviceHost?: string };
  }
}

const mapKey = import.meta.env.VITE_AMAP_JS_KEY as string | undefined;
const securityJsCode = import.meta.env.VITE_AMAP_SECURITY_JS_CODE as string | undefined;
let amapLoader: Promise<AMapApi> | undefined;

/** Real observable browser-map health, consumed by the settings page. */
export type AmapBrowserHealth = {
  status: "not_configured" | "checking" | "reachable" | "degraded" | "unreachable";
  detail: string;
  checkedAt?: string;
};

let browserHealth: AmapBrowserHealth = { status: "not_configured", detail: "尚未加载高德浏览器地图。" };

export const getAmapBrowserHealth = (): AmapBrowserHealth => browserHealth;

const setBrowserHealth = (next: AmapBrowserHealth) => {
  browserHealth = { ...next, checkedAt: new Date().toISOString() };
};

// A hosting page may have loaded the official AMap global before this bundle.
// That is usable without inventing a Key; absent both the public Key and the
// real global, callers still show the explicit no-map fallback.
export const isAmapBrowserConfigured = Boolean(mapKey) || (typeof window !== "undefined" && Boolean(window.AMap));

const AMAP_LOAD_TIMEOUT_MS = 12_000;

export function loadAmapBrowserApi(): Promise<AMapApi> {
  if (window.AMap) {
    setBrowserHealth({ status: "reachable", detail: "高德地图全局脚本已可用。" });
    return Promise.resolve(window.AMap);
  }
  if (amapLoader) return amapLoader;
  if (!mapKey) {
    setBrowserHealth({ status: "not_configured", detail: "未配置高德 JS API Key，未加载地图脚本。" });
    return Promise.reject(new Error("未配置高德 JS API Key"));
  }
  setBrowserHealth({ status: "checking", detail: "正在加载高德地图脚本…" });
  amapLoader = new Promise((resolve, reject) => {
    const timeoutId = setTimeout(() => {
      setBrowserHealth({ status: "unreachable", detail: "高德地图脚本加载超时，请检查网络与 Key 配置。" });
      reject(new Error("高德地图脚本加载超时"));
    }, AMAP_LOAD_TIMEOUT_MS);
    if (securityJsCode) window._AMapSecurityConfig = { securityJsCode };
    const script = document.createElement("script");
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(mapKey)}`;
    script.async = true;
    script.onload = () => {
      clearTimeout(timeoutId);
      if (window.AMap) {
        setBrowserHealth({ status: "reachable", detail: "高德地图脚本已成功加载，地图可渲染。" });
        resolve(window.AMap);
      } else {
        setBrowserHealth({ status: "degraded", detail: "高德地图脚本加载完成但全局对象缺失。" });
        reject(new Error("高德地图脚本加载失败"));
      }
    };
    script.onerror = () => {
      clearTimeout(timeoutId);
      setBrowserHealth({ status: "unreachable", detail: "无法连接高德地图，请检查 Key 与域名白名单。" });
      reject(new Error("无法连接高德地图，请检查 Key 与域名白名单"));
    };
    document.head.appendChild(script);
  });
  return amapLoader;
}
