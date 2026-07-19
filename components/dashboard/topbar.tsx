"use client";

import type { MouseEvent, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Bell, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { getPageTitle, getPortalTitle } from "@/lib/ui-copy";
import { useCallback, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";

export function Topbar({
  sidebarComponent,
  userRole,
}: {
  sidebarComponent: ReactNode;
  userRole: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const pageTitle = getPageTitle(pathname);
  const portalTitle = getPortalTitle(userRole);
  const headerTitle = pageTitle === "Comercio Aliado" ? portalTitle : pageTitle;

  const handleSheetLinkClickCapture = useCallback(
    (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest("a") as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || !href.startsWith("/")) return;

      e.preventDefault();
      setOpen(false);

      window.setTimeout(() => {
        router.push(href);
      }, 320);
    },
    [router]
  );

  return (
    <header className="flex h-14 lg:h-16 items-center justify-between border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 sticky top-0 z-40 px-4 lg:px-6 shadow-sm">
      <div className="flex items-center gap-3">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden text-foreground">
              <Menu className="h-6 w-6" />
              <span className="sr-only">Abrir menú</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64 border-none" onClickCapture={handleSheetLinkClickCapture}>
            {sidebarComponent}
          </SheetContent>
        </Sheet>
        <h1 className="text-lg lg:text-xl font-semibold text-foreground truncate">{headerTitle}</h1>
      </div>
      <div className="flex items-center space-x-2 lg:space-x-4">
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
          <Bell className="h-5 w-5" />
        </Button>
        <div className="flex h-8 w-11 items-center justify-center overflow-hidden rounded-lg border border-border bg-card p-1 shadow-sm lg:h-10 lg:w-14">
          <Image
            src="/img/Logo_Real.jpeg"
            alt="Logo Appmototool"
            width={160}
            height={90}
            className="h-auto w-full object-contain"
          />
        </div>
      </div>
    </header>
  );
}
