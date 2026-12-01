import { ROUTES } from "@/config/routes";
import { redirect } from "@/i18n/navigation";

/** No landing page: an authenticated visit to "/" goes straight to the dashboard. */
export default function RootPage() {
  redirect({ href: ROUTES.dashboard, locale: "fa" });
}
