'use client'

import { LogOut } from "lucide-react";
import { logout } from "@/app/auth-actions";

export function LogoutButton() {
  return (
    <button 
      onClick={() => logout()}
      className="flex w-full items-center rounded-md px-3 py-2.5 text-base font-semibold text-sidebar-foreground/95 hover:bg-sidebar-accent hover:text-sidebar-primary transition-colors mt-2"
    >
      <LogOut className="mr-3 h-5 w-5" />
      Cerrar Sesión
    </button>
  );
}
