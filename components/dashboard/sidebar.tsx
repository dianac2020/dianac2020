import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/app/auth-actions";
import { LogoutButton } from "@/components/auth/logout-button";
import { SidebarNavLink, type SidebarIconName } from "@/components/dashboard/sidebar-nav-link";

interface SidebarProps {
  isMobile?: boolean;
}

export async function Sidebar({ isMobile }: SidebarProps = {}) {
  const user = await getCurrentUser();
  
  const sidebarItems: Array<{
    title: string;
    href: string;
    iconName: SidebarIconName;
    roles: string[];
  }> = [
    {
      title: "Dashboard",
      href: "/overview",
      iconName: "LayoutDashboard",
      roles: ['ADMIN', 'OPERADOR', 'OFICIAL_CUMPLIMIENTO', 'GESTOR_VANTI', 'COMERCIO']
    },
    {
      title: "Comercios",
      href: "/commerces",
      iconName: "Store",
      roles: ['ADMIN', 'OPERADOR', 'OFICIAL_CUMPLIMIENTO', 'GESTOR_VANTI', 'COMERCIO']
    },
    {
      title: "Aprobaciones",
      href: "/approvals",
      iconName: "BadgeCheck",
      roles: ['ADMIN', 'OFICIAL_CUMPLIMIENTO', 'GESTOR_VANTI']
    },
    {
      title: "Ventas",
      href: "/sales",
      iconName: "ReceiptText",
      roles: ['ADMIN', 'COMERCIO', 'OPERADOR']
    },
    {
      title: "Originación",
      href: "/b2b",
      iconName: "CreditCard",
      roles: ['ADMIN', 'OPERADOR', 'COMERCIO']
    },
    {
      title: "Portal Cliente",
      href: "/b2c",
      iconName: "Landmark",
      roles: ['ADMIN', 'OPERADOR', 'COMERCIO', 'CLIENTE']
    },
    {
      title: "Riesgo",
      href: "/risk",
      iconName: "Gauge",
      roles: ['ADMIN']
    },
    {
      title: "Configuración",
      href: "/settings",
      iconName: "Settings",
      roles: ['ADMIN']
    },
    {
      title: "Usuarios",
      href: "/users",
      iconName: "Users",
      roles: ['ADMIN']
    },
    {
      title: "Ayuda y Soporte",
      href: "/help",
      iconName: "HelpCircle",
      roles: ['ADMIN', 'OPERADOR', 'OFICIAL_CUMPLIMIENTO', 'GESTOR_VANTI', 'COMERCIO', 'CLIENTE']
    },
  ];

  return (
    <div className={cn(
      "flex flex-col bg-gradient-to-b from-sidebar to-sidebar-accent text-sidebar-foreground",
      isMobile ? "w-full" : "w-64 border-r border-sidebar-border hidden lg:flex"
    )}>
      <div className={cn("flex flex-col", isMobile ? "h-[100dvh]" : "h-full")}>
      <div className="shrink-0 flex flex-col items-center border-b border-sidebar-border py-6 px-4">
        <div className="w-full max-w-[220px] px-2 py-3">
          <div className="flex items-center gap-2">
            <div className="text-2xl font-bold tracking-tight text-white">M&F</div>
            <div className="text-lg font-semibold text-blue-400">Fintech</div>
          </div>
          <div className="mt-1 text-sm font-medium text-slate-300">Plataforma</div>
        </div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 p-4">
        {sidebarItems.map((item) => {
          if (user && !item.roles.includes(user.role)) return null;
          
          return (
            <SidebarNavLink
              key={item.href}
              href={item.href}
              title={item.title}
              iconName={item.iconName}
            />
          );
        })}
        <div className="pt-4 mt-4 border-t border-sidebar-border">
           <LogoutButton />
        </div>
      </nav>
      <div className="shrink-0 border-t border-sidebar-border p-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <div className="flex items-center">
          <div className="ml-3 overflow-hidden">
            <p className="text-base font-semibold text-sidebar-foreground truncate">{user?.name || 'Usuario'}</p>
            <p className="text-sm text-sidebar-foreground/85 truncate" title={user?.email}>{user?.email || 'No conectado'}</p>
            <p className="text-sm text-sidebar-primary mt-1 font-medium">
              {user?.role === 'ADMIN' ? 'Admin' :
               user?.role === 'OPERADOR' ? 'Operador' :
               user?.role === 'OFICIAL_CUMPLIMIENTO' ? 'Oficial Cumplimiento' :
               user?.role === 'GESTOR_VANTI' ? 'Gestor Vanti' : 'Comercio'}
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
