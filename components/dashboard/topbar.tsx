"use client";

import type { MouseEvent, ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Bell, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { getPageTitle } from "@/lib/ui-copy";
import { useCallback, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

export function Topbar({
  sidebarComponent,
}: {
  sidebarComponent: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const pageTitle = getPageTitle(pathname);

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
        <h1 className="text-lg lg:text-xl font-semibold text-foreground truncate">{pageTitle}</h1>
      </div>
      <div className="flex items-center space-x-2 lg:space-x-4">
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-primary">
          <Bell className="h-5 w-5" />
        </Button>
        <Avatar className="h-8 w-8 lg:h-10 lg:w-10 ring-2 ring-background shadow-sm">
          <AvatarFallback className="bg-black text-white font-bold text-xs lg:text-sm">
            MT
          </AvatarFallback>
        </Avatar>
      </div>
    </header>
  );
}
