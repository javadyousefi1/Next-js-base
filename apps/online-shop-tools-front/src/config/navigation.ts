import {
  BotIcon,
  ContactRoundIcon,
  CreditCardIcon,
  FlaskConicalIcon,
  ImageIcon,
  LayoutDashboardIcon,
  MountainIcon,
  PackageIcon,
  ReceiptIcon,
  SettingsIcon,
  ShirtIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  UserRoundIcon,
  UsersIcon,
  WandSparklesIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";

import { ROUTES, type AppRoute } from "./routes";

/** Key in the `Nav` messages namespace. */
type NavLabelKey =
  | "dashboard"
  | "users"
  | "catalogManagement"
  | "models"
  | "poses"
  | "backgrounds"
  | "modelPoses"
  | "creditManagement"
  | "creditPackages"
  | "creditSettings"
  | "wallets"
  | "walletTransactions"
  | "payments"
  | "oversight"
  | "catalogItems"
  | "generations"
  | "aiCalls"
  | "catalogTest"
  | "generationTest"
  | "settings";

/** A link to a page. */
export type NavLink = {
  href: AppRoute;
  labelKey: NavLabelKey;
  icon: LucideIcon;
};

/** A collapsible item that holds links (it has no page of its own). */
export type NavParent = {
  labelKey: NavLabelKey;
  icon: LucideIcon;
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
      { href: ROUTES.users, labelKey: "users", icon: UsersIcon },
      {
        labelKey: "catalogManagement",
        icon: ShirtIcon,
        children: [
          { href: ROUTES.models, labelKey: "models", icon: UserRoundIcon },
          { href: ROUTES.poses, labelKey: "poses", icon: ImageIcon },
          { href: ROUTES.backgrounds, labelKey: "backgrounds", icon: MountainIcon },
          { href: ROUTES.modelPoses, labelKey: "modelPoses", icon: ContactRoundIcon },
        ],
      },
      {
        labelKey: "creditManagement",
        icon: WalletIcon,
        children: [
          { href: ROUTES.creditPackages, labelKey: "creditPackages", icon: PackageIcon },
          { href: ROUTES.creditSettings, labelKey: "creditSettings", icon: SlidersHorizontalIcon },
          { href: ROUTES.wallets, labelKey: "wallets", icon: WalletIcon },
          { href: ROUTES.walletTransactions, labelKey: "walletTransactions", icon: ReceiptIcon },
          { href: ROUTES.payments, labelKey: "payments", icon: CreditCardIcon },
        ],
      },
      {
        labelKey: "oversight",
        icon: SparklesIcon,
        children: [
          { href: ROUTES.catalogItems, labelKey: "catalogItems", icon: ShirtIcon },
          { href: ROUTES.generations, labelKey: "generations", icon: SparklesIcon },
          { href: ROUTES.aiCalls, labelKey: "aiCalls", icon: BotIcon },
          { href: ROUTES.catalogTest, labelKey: "catalogTest", icon: FlaskConicalIcon },
          { href: ROUTES.generationTest, labelKey: "generationTest", icon: WandSparklesIcon },
        ],
      },
      { href: ROUTES.settings, labelKey: "settings", icon: SettingsIcon },
    ],
  },
];
