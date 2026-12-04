import type messages from "../../messages/fa.json";
import { ROUTES } from "./routes";

/** A label from the `Nav` messages. */
export type BreadcrumbLabelKey = keyof (typeof messages)["Nav"];

/**
 * Breadcrumb label per page. The trail is built from the URL (`/items/42/edit` → `/`, `/items`,
 * `/items/42`, `/items/42/edit`), so a nested page only needs its own entry; a `[param]` segment
 * matches any value (`"/items/[id]": "itemDetails"`).
 */
export const BREADCRUMBS: Readonly<Record<string, BreadcrumbLabelKey>> = {
  [ROUTES.dashboard]: "dashboard",
  [ROUTES.users]: "users",
  [ROUTES.models]: "models",
  [ROUTES.poses]: "poses",
  [ROUTES.backgrounds]: "backgrounds",
  [ROUTES.creditPackages]: "creditPackages",
  [ROUTES.creditSettings]: "creditSettings",
  [ROUTES.wallets]: "wallets",
  [ROUTES.walletTransactions]: "walletTransactions",
  [ROUTES.payments]: "payments",
  [ROUTES.catalogItems]: "catalogItems",
  [ROUTES.generations]: "generations",
  [ROUTES.aiCalls]: "aiCalls",
  [ROUTES.catalogTest]: "catalogTest",
  [ROUTES.generationTest]: "generationTest",
  [ROUTES.modelPoses]: "modelPoses",
  [ROUTES.settings]: "settings",
};
