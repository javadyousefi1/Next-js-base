import type { NavChild, NavGroup, NavLink, NavParent } from "@/config/navigation";
import { ROUTES } from "@/config/routes";

/** The dashboard is active only on itself, other pages on their subpages too. */
export function isActive(pathname: string, href: string) {
  if (href === ROUTES.dashboard) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export type ActiveNavLink = NavLink & { isActive: boolean };
export type ActiveNavChild = NavChild & { isActive: boolean };
export type ActiveNavParent = Omit<NavParent, "children"> & {
  /** Any child is active. */
  isActive: boolean;
  children: ActiveNavChild[];
};
export type ActiveNavItem = ActiveNavLink | ActiveNavParent;
export type ActiveNavGroup = Omit<NavGroup, "items"> & { items: ActiveNavItem[] };

/** Marks the active links of the groups; a parent is active when any of its children is. */
export function markActive(groups: readonly NavGroup[], pathname: string): ActiveNavGroup[] {
  return groups.map((group) => ({
    ...group,
    items: group.items.map((item): ActiveNavItem => {
      if (!("children" in item)) return { ...item, isActive: isActive(pathname, item.href) };
      // `/clients/invites` also starts with `/clients`: only the longest matching child is active.
      const current = item.children
        .filter((child) => isActive(pathname, child.href))
        .reduce((best, child) => (child.href.length > best.length ? child.href : best), "");
      const children = item.children.map((child) => ({
        ...child,
        isActive: child.href === current,
      }));
      return { ...item, children, isActive: children.some((child) => child.isActive) };
    }),
  }));
}
