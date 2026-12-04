import {
  BriefcaseIcon,
  ContactRoundIcon,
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
  | "clientsGroup"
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

/** A collapsible item that holds links (it has no page of its own). */
export type NavParent = {
  labelKey: NavLabelKey;
  icon: LucideIcon;
  /** Roles that see it (any of them); omitted = everyone. */
  roles?: readonly string[];
  children: readonly NavLink[];
};

export type NavItem = NavLink | NavParent;

export type NavGroup = {
  /** Key in the `Nav` messages namespace. */
  labelKey: "main";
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
      {
        labelKey: "clientsGroup",
        icon: BriefcaseIcon,
        roles: ["lawyer"],
        children: [
          { href: ROUTES.clients, labelKey: "clients", icon: ContactRoundIcon },
          { href: ROUTES.clientInvites, labelKey: "clientInvites", icon: Link2Icon },
        ],
      },
      { href: ROUTES.settings, labelKey: "settings", icon: SettingsIcon },
    ],
  },
];
