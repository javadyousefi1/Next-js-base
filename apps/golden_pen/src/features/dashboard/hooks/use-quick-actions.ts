"use client";

import {
  BriefcaseIcon,
  Link2Icon,
  ShieldCheckIcon,
  UserPlusIcon,
  UserRoundIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { ROUTES } from "@/config/routes";
import { useInviteDialog } from "@/features/client-invites/hooks/use-invite-dialog";
import { useClientActions } from "@/features/clients/hooks/use-client-actions";
import { useInviteLinkActions } from "@/features/invite-links/hooks/use-invite-link-actions";

import { IDENTITY_REQUESTS_HREF } from "./use-admin-pulse";
import { useDashboardAudience } from "./use-dashboard-audience";

type QuickAction = {
  id: string;
  icon: LucideIcon;
  label: string;
  hint: string;
  /** The highlighted first tile. */
  primary?: boolean;
} & ({ href: string; onClick?: undefined } | { onClick: () => void; href?: undefined });

/**
 * The shortcut tiles: a super-admin's (invite-link modal, identity requests, profile, users) or a
 * lawyer's (new client, new invite link, clients, profile) — four tiles either way, so the card
 * keeps its size; empty for the other roles.
 */
export function useQuickActions(): { visible: boolean; actions: QuickAction[] } {
  const t = useTranslations("Dashboard.actions");
  const { variant } = useDashboardAudience();
  const inviteLinks = useInviteLinkActions();
  const clients = useClientActions();
  const invites = useInviteDialog();

  const lawyer: QuickAction[] = [
    {
      id: "create-client",
      icon: UserPlusIcon,
      label: t("createClient"),
      hint: t("createClientHint"),
      primary: true,
      onClick: clients.create,
    },
    {
      id: "create-client-invite",
      icon: Link2Icon,
      label: t("createClientInvite"),
      hint: t("createClientInviteHint"),
      onClick: () => invites.open(),
    },
    {
      id: "clients",
      icon: BriefcaseIcon,
      label: t("clients"),
      hint: t("clientsHint"),
      href: ROUTES.clients,
    },
    {
      id: "profile",
      icon: UserRoundIcon,
      label: t("myProfile"),
      hint: t("myProfileHint"),
      href: ROUTES.profile,
    },
  ];

  const admin: QuickAction[] = [
    {
      id: "create-invite-link",
      icon: Link2Icon,
      label: t("createInviteLink"),
      hint: t("createInviteLinkHint"),
      primary: true,
      onClick: inviteLinks.create,
    },
    {
      id: "review-identity",
      icon: ShieldCheckIcon,
      label: t("reviewIdentity"),
      hint: t("reviewIdentityHint"),
      href: IDENTITY_REQUESTS_HREF,
    },
    {
      id: "profile",
      icon: UserRoundIcon,
      label: t("myProfile"),
      hint: t("myProfileHint"),
      href: ROUTES.profile,
    },
    {
      id: "users",
      icon: UsersIcon,
      label: t("users"),
      hint: t("usersHint"),
      href: ROUTES.users,
    },
  ];

  return { visible: variant !== "none", actions: variant === "lawyer" ? lawyer : admin };
}
