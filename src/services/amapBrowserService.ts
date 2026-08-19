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

// A hosting page may have loaded the official AMap global before this bundle.
// That is usable without inventing a Key; absent both the public Key and the
// real global, callers still show the explicit no-map fallback.
export const isAmapBrowserConfigured = Boolean(mapKey) || (typeof window !== "undefined" && Boolean(window.AMap));

export function loadAmapBrowserApi(): Promise<AMapApi> {
  if (window.AMap) return Promise.resolve(window.AMap);
  if (amapLoader) return amapLoader;
  amapLoader = new Promise((resolve, reject) => {
    if (!mapKey) {
      reject(new Error("未配置高德 JS API Key"));
      return;
    }
    if (securityJsCode) window._AMapSecurityConfig = { securityJsCode };
    const script = document.createElement("script");
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${encodeURIComponent(mapKey)}`;
    script.async = true;
    script.onload = () => window.AMap ? resolve(window.AMap) : reject(new Error("高德地图脚本加载失败"));
    script.onerror = () => reject(new Error("无法连接高德地图，请检查 Key 与域名白名单"));
    document.head.appendChild(script);
  });
  return amapLoader;
}
