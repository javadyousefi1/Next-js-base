"use client";

import { cn } from "@repo/ui/lib/utils";

import { useAiCallDetails } from "../hooks/use-ai-call-details";
import type { AiCall } from "../schemas/ai-call.schema";

/** Everything recorded for one AI call, rendered inside `modal.open` by the AI calls table. */
export function AiCallDetails({ call }: { call: AiCall }) {
  const { sections, blocks } = useAiCallDetails(call);

  return (
    <div className="flex max-h-[70vh] flex-col gap-5 overflow-y-auto pe-1">
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{section.title}</h3>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {section.rows.map((row) => (
              <div key={row.label} className="flex justify-between gap-3 border-b py-1">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd
                  dir={row.ltr ? "ltr" : undefined}
                  className={cn("text-end break-all", row.ltr && "font-mono text-xs")}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      {blocks.map((block) => (
        <section key={block.title} className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{block.title}</h3>
          <pre
            dir="ltr"
            className="max-h-72 overflow-auto rounded-md bg-muted p-3 text-start font-mono text-xs whitespace-pre-wrap"
          >
            {block.text}
          </pre>
        </section>
      ))}
    </div>
  );
}
