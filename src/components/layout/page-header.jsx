import React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions, children, className }) {
  const rightSlot = actions || children;

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border mb-3",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="font-heading text-lg font-extrabold tracking-tight text-foreground truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2 min-w-0 shrink-0">{rightSlot}</div>}
    </div>
  );
}
