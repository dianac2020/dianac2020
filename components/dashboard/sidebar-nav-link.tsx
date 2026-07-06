"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BadgeCheck,
  ClipboardList,
  CreditCard,
  Gauge,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Store,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS = {
  LayoutDashboard,
  Store,
  BadgeCheck,
  ClipboardList,
  ReceiptText,
  CreditCard,
  Landmark,
  Gauge,
  Settings,
  Users,
  HelpCircle,
} as const;

export type SidebarIconName = keyof typeof ICONS;

export function SidebarNavLink({
  href,
  title,
  iconName,
}: {
  href: string;
  title: string;
  iconName: SidebarIconName;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  const Icon = ICONS[iconName];

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex items-center rounded-md px-3 py-2.5 text-base font-semibold transition-colors",
        isActive
          ? "bg-sidebar-accent text-sidebar-primary"
          : "text-sidebar-foreground/95 hover:bg-sidebar-accent hover:text-sidebar-primary",
      )}
    >
      <Icon className={cn("mr-3 h-5 w-5", isActive && "stroke-[2.5px]")} />
      {title}
    </Link>
  );
}
