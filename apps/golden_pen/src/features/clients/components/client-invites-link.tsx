import { buttonVariants } from "@repo/ui/components/button";
import { ChevronLeftIcon, LinkIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ROUTES } from "@/config/routes";
import { Link } from "@/i18n/navigation";

/** Page-header button of the clients page that leads to the invite links (a plain link, server-rendered). */
export async function ClientInvitesLink() {
  const t = await getTranslations("Clients");

  return (
    <Link
      href={ROUTES.clientInvites}
      className={buttonVariants({ variant: "outline", size: "lg", className: "gap-2 px-3.5" })}
    >
      <LinkIcon aria-hidden />
      {t("invitesLink")}
      <ChevronLeftIcon className="size-3.5 text-muted-foreground" aria-hidden />
    </Link>
  );
}
