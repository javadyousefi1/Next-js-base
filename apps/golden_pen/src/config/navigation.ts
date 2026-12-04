import {
  LayoutDashboardIcon,
  Link2Icon,
  SettingsIcon,
  ShieldCheckIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";

import { ROUTES, type AppRoute } from "./routes";

/** Key in the `Nav` messages namespace. */
type NavLabelKey =
  | "dashboard"
  | "users"
  | "inviteLinks"
  | "identityRequests"
  | "userManagement"
  | "clientsSection"
  | "clientsGroup"
  | "clientList"
  | "clients"
  | "clientInvites"
  | "settings";

/** A link to a page. */
export type NavLink = {
  href: AppRoute;
  labelKey: NavLabelKey;
  icon: LucideIcon;
  /** Roles that see it (any of them); omitted = everyone. */
  roles?: readonly string[];
};

/** A link inside a collapsible item; the icon is optional (the clients sub-items have none). */
export type NavChild = Omit<NavLink, "icon"> & { icon?: LucideIcon };

/** A collapsible item that holds links (it has no page of its own). */
export type NavParent = {
  labelKey: NavLabelKey;
  icon: LucideIcon;
  /** Roles that see it (any of them); omitted = everyone. */
  roles?: readonly string[];
  children: readonly NavChild[];
};

export type NavItem = NavLink | NavParent;

export type NavGroup = {
  /** Key in the `Nav` messages namespace. */
  labelKey: "main" | "clientsSection" | "account";
  items: readonly NavItem[];
};

/** Sidebar groups. Add a page → add it to `ROUTES` and here. */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    labelKey: "main",
    items: [
      { href: ROUTES.dashboard, labelKey: "dashboard", icon: LayoutDashboardIcon },
      {
        labelKey: "userManagement",
        icon: UsersIcon,
        roles: ["super-admin"],
        children: [
          { href: ROUTES.users, labelKey: "users", icon: UsersIcon },
          { href: ROUTES.inviteLinks, labelKey: "inviteLinks", icon: Link2Icon },
          { href: ROUTES.identityRequests, labelKey: "identityRequests", icon: ShieldCheckIcon },
        ],
      },
    ],
  },
  {
    labelKey: "clientsSection",
    items: [
      {
        labelKey: "clientsGroup",
        icon: UsersIcon,
        roles: ["lawyer"],
        children: [
          { href: ROUTES.clients, labelKey: "clientList" },
          { href: ROUTES.clientInvites, labelKey: "clientInvites" },
        ],
      },
    ],
  },
  {
    labelKey: "account",
    items: [{ href: ROUTES.settings, labelKey: "settings", icon: SettingsIcon }],
  },
];
