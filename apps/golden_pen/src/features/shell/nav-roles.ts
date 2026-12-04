import type { NavGroup, NavItem } from "@/config/navigation";

const isVisible = (item: { roles?: readonly string[] }, roles: readonly string[]) =>
  !item.roles || item.roles.some((role) => roles.includes(role));

/**
 * Keeps the items the roles may see (an item without `roles` is for everyone). A parent loses the
 * children that are hidden and disappears when none is left; a group without items disappears too. Unknown roles (session still
 * loading) see only the items without `roles`.
 */
export function filterNavByRoles(
  groups: readonly NavGroup[],
  roles: readonly string[],
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.flatMap((item): NavItem[] => {
        if (!isVisible(item, roles)) return [];
        if (!("children" in item)) return [item];
        const children = item.children.filter((child) => isVisible(child, roles));
        return children.length > 0 ? [{ ...item, children }] : [];
      }),
    }))
    .filter((group) => group.items.length > 0);
}
