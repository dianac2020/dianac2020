'use client'

import { LogOut } from "lucide-react";
import { logout } from "@/app/auth-actions";
import { cn } from "@/lib/utils";

export function LogoutButton({ className }: { className?: string } = {}) {
  return (
    <button 
      onClick={() => logout()}
      className={cn(
        "mt-2 flex w-full items-center rounded-md px-3 py-2.5 text-base font-semibold text-sidebar-foreground/95 hover:bg-sidebar-accent hover:text-sidebar-primary transition-colors",
        className,
      )}
    >
      <LogOut className="mr-3 h-5 w-5" />
      Cerrar Sesión
    </button>
  );
}
