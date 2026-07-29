"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export function Switch({
  checked,
  onCheckedChange,
  disabled,
  className,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border bg-muted transition-colors outline-none disabled:pointer-events-none disabled:opacity-50 data-[state=checked]:bg-primary",
        checked && "data-[state=checked]",
        className,
      )}
      data-state={checked ? "checked" : "unchecked"}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-5 w-5 translate-x-0.5 rounded-full bg-background shadow-sm ring-0 transition-transform",
          checked && "translate-x-5",
        )}
      />
    </button>
  );
}

