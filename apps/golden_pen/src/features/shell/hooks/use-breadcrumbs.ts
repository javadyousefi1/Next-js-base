"use client";

import { useTranslations } from "next-intl";

import { usePathname } from "@/i18n/navigation";

import { breadcrumbTrail, withSections } from "../breadcrumb-trail";

/**
 * Breadcrumb items for the current (locale-less) pathname; the last one is the current page. A
 * section crumb («پرونده و موکل») has no `href`: it is a label, not a link.
 */
export function useBreadcrumbs() {
  const t = useTranslations("Nav");
  const trail = withSections(breadcrumbTrail(usePathname()));
  return trail.map(({ href, labelKey }, index) => ({
    href,
    label: t(labelKey),
    isCurrent: index === trail.length - 1,
  }));
}
