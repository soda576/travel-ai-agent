export type SupportedCity = {
  id: string;
  name: string;
  country: string;
  region?: string;
  center: {
    lat: number;
    lng: number;
  };
  timezone: string;
  currency?: string;
  language: string;
  isEnabled: boolean;
};
