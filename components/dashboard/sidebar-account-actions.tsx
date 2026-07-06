'use client'

import { ChangePasswordDialog } from "@/components/auth/change-password-dialog";
import { LogoutButton } from "@/components/auth/logout-button";

export function SidebarAccountActions() {
  return (
    <div className="pt-4 mt-4 border-t border-sidebar-border">
      <ChangePasswordDialog />
      <LogoutButton />
    </div>
  );
}
