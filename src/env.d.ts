declare module "*.jpg" {
  const src: string;
  export default src;
}
declare module "*.png" {
  const src: string;
  export default src;
}

interface ImportMetaEnv {
  readonly DEV: boolean;
  /** Optional base URL of the COLOURS multi-agent AI backend. Read-only; configured outside the frontend. */
  readonly VITE_COLOURS_AI_URL?: string;
  /** Optional public Mapbox GL JS access token for GeoMap mode. */
  readonly VITE_MAPBOX_TOKEN?: string;
  /** Optional public Google Maps JS API key for GeoMap mode. */
  readonly VITE_GOOGLE_MAPS_API_KEY?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
