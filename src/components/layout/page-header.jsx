import React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions, children, className }) {
  const rightSlot = actions || children;

  return (
    <div
      className={cn(
        "flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-border mb-6",
        className
      )}
    >
      <div className="min-w-0">
        <h1 className="font-heading text-xl font-extrabold tracking-tight text-foreground truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2 min-w-0">{rightSlot}</div>}
    </div>
  );
}
