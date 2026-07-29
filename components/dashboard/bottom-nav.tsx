'use client';

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { 
  LayoutDashboard, 
  Gauge,
  Store,
  BadgeCheck,
  CreditCard,
  ReceiptText,
  Landmark,
  Settings,
  Menu
} from "lucide-react";
import { includesAllowedRole, isAdvisorRole } from "@/lib/role-access";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useCallback, useState } from "react";

interface BottomNavProps {
  userRole?: string;
  userCanCreateAdvisors?: boolean;
  sidebarComponent: ReactNode;
}

export function BottomNav({ userRole, userCanCreateAdvisors, sidebarComponent }: BottomNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const isProduction = process.env.NODE_ENV === "production";

  const advisorLeaderNavItems = [
    {
      title: "Dashboard",
      href: "/overview",
      icon: LayoutDashboard,
    },
    {
      title: "Comercios",
      href: "/commerces",
      icon: Store,
    },
    {
      title: "Seguimiento",
      href: "/tracking",
      icon: Gauge,
    },
    {
      title: "Ayuda",
      href: "/help",
      icon: BadgeCheck,
    }
  ];

  const advisorStandardNavItems = [
    {
      title: "Comercios",
      href: "/commerces",
      icon: Store,
    },
    {
      title: "Seguimiento",
      href: "/tracking",
      icon: Gauge,
    },
    {
      title: "Perfil",
      href: "/settings",
      icon: Settings,
    },
    {
      title: "Ayuda",
      href: "/help",
      icon: BadgeCheck,
    },
  ];

  const defaultNavItems = [
    {
      title: userRole === "ALIADO_AVANTI" ? "Campo" : "Resumen",
      href: userRole === "ALIADO_AVANTI" ? "/avanti/dashboard" : "/overview",
      icon: LayoutDashboard,
      roles: ['ADMIN', 'OPERADOR', 'OFICIAL_CUMPLIMIENTO', 'ALIADO_AVANTI', 'COMERCIO', 'ASESOR_COMERCIAL']
    },
    {
      title: "Comercios",
      href: "/commerces",
      icon: Store,
      roles: ['ADMIN', 'OPERADOR', 'ASESOR_COMERCIAL', 'COMERCIO']
    },
    {
      title: "Auditoría",
      href: "/approvals",
      icon: BadgeCheck,
      roles: ['ADMIN', 'OFICIAL_CUMPLIMIENTO']
    },
    {
      title: "Contratos",
      href: "/contracts",
      icon: CreditCard,
      roles: ['GESTOR_FINANCIERO']
    },
    {
      title: "Ventas",
      href: "/sales",
      icon: ReceiptText,
      roles: ['ADMIN', 'COMERCIO', 'OPERADOR']
    },
    {
      title: "Mi cuenta",
      href: "/b2c",
      icon: Landmark,
      roles: ['CLIENTE']
    }
  ];

  const commerceNavItems = [
    {
      title: "Ventas",
      href: "/sales",
      icon: ReceiptText,
    },
    {
      title: "Ayuda",
      href: "/help",
      icon: BadgeCheck,
    },
  ];

  // Filter items based on user role
  const visibleItems = userRole === "COMERCIO"
    ? commerceNavItems
    : isAdvisorRole(userRole)
      ? userCanCreateAdvisors
        ? advisorLeaderNavItems
        : advisorStandardNavItems
      : defaultNavItems.filter((item) => !userRole || includesAllowedRole(userRole, item.roles));
  const filteredVisibleItems = isProduction ? visibleItems.filter((item) => item.href !== "/b2c") : visibleItems;
  // Only show max 4 items on bottom nav to prevent crowding
  const displayItems = filteredVisibleItems.slice(0, 4);

  const handleSheetLinkClickCapture = useCallback(
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return;

      e.preventDefault();
      setMenuOpen(false);

      window.setTimeout(() => {
        router.push(href);
      }, 320);
    },
    [router]
  );

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 px-2 pb-safe lg:hidden shadow-[0_-4px_10px_rgba(0,0,0,0.05)]">
      {displayItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
        
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center justify-center w-full h-full gap-1 transition-colors",
              isActive 
                ? "text-primary" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <item.icon className={cn("h-5 w-5", isActive && "stroke-[2.5px]")} />
            <span className="text-[10px] font-medium leading-none">{item.title}</span>
          </Link>
        );
      })}
      
      {/* Menu / More options trigger */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetTrigger asChild>
          <button className="flex flex-col items-center justify-center w-full h-full gap-1 text-muted-foreground hover:text-foreground transition-colors">
            <Menu className="h-5 w-5" />
            <span className="text-[10px] font-medium leading-none">Menú</span>
          </button>
        </SheetTrigger>
        <SheetContent side="right" className="p-0 w-72 border-none" onClickCapture={handleSheetLinkClickCapture}>
          {sidebarComponent}
        </SheetContent>
      </Sheet>
    </div>
  );
}
