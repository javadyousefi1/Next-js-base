import { API_ROUTES } from "@/config/routes";

/**
 * A private backend image (`/api/poses/:id/image`, a model's angle photo, …) as a browser
 * `<img src>`, through `/api/proxy-image` (adds the access token; binary, so not the JSON proxy).
 */
export function imageSrc(backendPath: string): string {
  return `${API_ROUTES.proxyImage}${backendPath}`;
}
