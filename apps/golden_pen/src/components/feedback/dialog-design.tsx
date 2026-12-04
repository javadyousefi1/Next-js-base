import { DialogDescription, DialogHeader, DialogTitle } from "@repo/ui/components/dialog";
import type { ReactNode } from "react";

/**
 * `modal.open` options of the 512px form dialogs of the clients design: page background, 24px
 * padding, the ✕ 16px from the corner. Pass `{ size: "lg", className: DESIGN_DIALOG_CLASS }` and
 * render a `<DialogHeading>` as the first element of the content.
 */
export const DESIGN_DIALOG_CLASS =
  "gap-5 bg-background p-6 sm:max-w-lg **:data-[slot=dialog-close]:end-4 **:data-[slot=dialog-close]:top-4 **:data-[slot=dialog-close]:text-muted-foreground";

type DialogHeadingProps = {
  title: ReactNode;
  description?: ReactNode;
};

/** Title (18px bold) and the muted line under it, with room for the ✕ at the end. */
export function DialogHeading({ title, description }: DialogHeadingProps) {
  return (
    <DialogHeader className="gap-1 pe-8">
      <DialogTitle className="text-lg leading-snug font-bold">{title}</DialogTitle>
      {description ? (
        <DialogDescription className="text-sm">{description}</DialogDescription>
      ) : null}
    </DialogHeader>
  );
}
