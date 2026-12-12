import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const DELTA_TONE_CLASSES = {
  up: "text-success",
  success: "text-success",
  down: "text-destructive",
  destructive: "text-destructive",
  warning: "text-warning",
  info: "text-info",
  neutral: "text-muted-foreground",
};

const ICON_TONE_CLASSES = {
  default: "bg-muted text-muted-foreground",
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  destructive: "bg-destructive/10 text-destructive",
  info: "bg-info/10 text-info",
};

export function StatCard({
  label,
  value,
  deltaText,
  deltaTone = "neutral",
  icon: Icon = null,
  tone = "primary",
  badgeText = null,
  href = null,
  className,
}) {
  const content = (
    <Card
      className={cn(
        "group relative p-4 bg-card border border-border shadow-none rounded-xl transition-colors duration-150 h-full flex flex-col justify-between",
        href && "hover:border-primary/40 hover:bg-accent/15 cursor-pointer",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs text-muted-foreground font-medium leading-tight">
          {label}
        </span>
        {Icon ? (
          <span
            className={cn(
              "h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105",
              ICON_TONE_CLASSES[tone] || ICON_TONE_CLASSES.primary
            )}
          >
            <Icon className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </div>
        {badgeText ? (
          <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-md bg-secondary text-foreground/80 tabular-nums shrink-0">
            {badgeText}
          </span>
        ) : null}
      </div>

      {deltaText ? (
        <div className="mt-2 flex items-center justify-between gap-2">
          <span
            className={cn(
              "text-xs font-medium tabular-nums truncate",
              DELTA_TONE_CLASSES[deltaTone] || DELTA_TONE_CLASSES.neutral
            )}
          >
            {deltaText}
          </span>
          {href ? (
            <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          ) : null}
        </div>
      ) : null}
    </Card>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
      >
        {content}
      </Link>
    );
  }
  return content;
}
