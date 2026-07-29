import { cn } from "@/lib/utils";
import { getRoleLabel } from "@/lib/ui-copy";
import { getCurrentUser } from "@/app/auth-actions";
import { SidebarAccountActions } from "@/components/dashboard/sidebar-account-actions";
import { SidebarNavLink, type SidebarIconName } from "@/components/dashboard/sidebar-nav-link";
import { isAdvisorRole, isStandardAdvisor } from "@/lib/role-access";
import Image from "next/image";

interface SidebarProps {
  isMobile?: boolean;
}

type SidebarItem = {
  title: string;
  href: string;
  iconName: SidebarIconName;
};

type RestrictedSidebarItem = SidebarItem & {
  roles: string[];
};

function isRestrictedSidebarItem(item: SidebarItem | RestrictedSidebarItem): item is RestrictedSidebarItem {
  return "roles" in item;
}

export async function Sidebar({ isMobile }: SidebarProps = {}) {
  const user = await getCurrentUser();
  const isProduction = process.env.NODE_ENV === "production";
  const roleLabel = getRoleLabel(user?.role);
  const displayedEmail =
    user?.role === "ALIADO_AVANTI" && user.email === "visitas.alcanos@appmototool.com"
      ? "supervisor.contrato@appmototool.com"
      : user?.email || "No conectado";

  const advisorSidebarItems: SidebarItem[] = [
    {
      title: "Dashboard",
      href: "/overview",
      iconName: "LayoutDashboard",
    },
    {
      title: "Comercios",
      href: "/commerces",
      iconName: "Store",
    },
    {
      title: "Seguimiento",
      href: "/tracking",
      iconName: "Gauge",
    },
    {
      title: "Directorio y Registro de Asesores",
      href: "/advisors",
      iconName: "Users",
    },
    {
      title: "Ayuda y Soporte",
      href: "/help",
      iconName: "HelpCircle",
    },
  ];

  const standardAdvisorSidebarItems: SidebarItem[] = [
    {
      title: "Comercios",
      href: "/commerces",
      iconName: "Store",
    },
    {
      title: "Seguimiento",
      href: "/tracking",
      iconName: "Gauge",
    },
    {
      title: "Perfil",
      href: "/settings",
      iconName: "Settings",
    },
    {
      title: "Ayuda y Soporte",
      href: "/help",
      iconName: "HelpCircle",
    },
  ];

  const commerceSidebarItems: SidebarItem[] = [
    {
      title: "Panel Ventas",
      href: "/sales",
      iconName: "ReceiptText",
    },
    {
      title: "Mis ventas",
      href: "/my-sales",
      iconName: "ClipboardList",
    },
    {
      title: "Ayuda y Soporte",
      href: "/help",
      iconName: "HelpCircle",
    },
  ];

  const defaultSidebarItems: RestrictedSidebarItem[] = [
    {
      title: user?.role === "ALIADO_AVANTI" ? "Validación Supervisor" : "Dashboard",
      href: user?.role === "ALIADO_AVANTI" ? "/avanti/dashboard" : "/overview",
      iconName: "LayoutDashboard",
      roles: ['ADMIN', 'OPERADOR', 'OFICIAL_CUMPLIMIENTO', 'ALIADO_AVANTI', 'COMERCIO', 'ASESOR', 'ASESOR_COMERCIAL']
    },
    {
      title: "Historial de Validaciones",
      href: "/avanti/history",
      iconName: "ClipboardList",
      roles: ["ALIADO_AVANTI", "ADMIN"],
    },
    {
      title: "Comercios",
      href: "/commerces",
      iconName: "Store",
      roles: ['ADMIN', 'OPERADOR', 'ASESOR', 'ASESOR_COMERCIAL', 'COMERCIO']
    },
    {
      title: "Auditoría",
      href: "/approvals",
      iconName: "BadgeCheck",
      roles: ['ADMIN', 'OFICIAL_CUMPLIMIENTO']
    },
    {
      title: "Control Supervisor del Contrato",
      href: "/admin/avanti",
      iconName: "ClipboardList",
      roles: ['ADMIN']
    },
    {
      title: "Contratos y Activación",
      href: "/contracts",
      iconName: "CreditCard",
      roles: ['GESTOR_FINANCIERO']
    },
    {
      title: "Historial de Activados",
      href: "/financial-manager/activation-history",
      iconName: "ClipboardList",
      roles: ['GESTOR_FINANCIERO']
    },
    {
      title: "Ventas",
      href: "/sales",
      iconName: "ReceiptText",
      roles: ['ADMIN', 'COMERCIO', 'OPERADOR', 'GESTOR_FINANCIERO']
    },
    {
      title: "Portal Cliente",
      href: "/b2c",
      iconName: "Landmark",
      roles: ['CLIENTE']
    },
    {
      title: "Usuarios",
      href: "/users",
      iconName: "Users",
      roles: ['ADMIN']
    },
    {
      title: "Directorio y Registro de Asesores",
      href: "/advisors",
      iconName: "Users",
      roles: ['ADMIN']
    },
    {
      title: "Ayuda y Soporte",
      href: "/help",
      iconName: "HelpCircle",
      roles: ['ADMIN', 'OPERADOR', 'ASESOR', 'ASESOR_COMERCIAL', 'ALIADO_AVANTI', 'OFICIAL_CUMPLIMIENTO', 'GESTOR_FINANCIERO', 'COMERCIO', 'CLIENTE']
    },
    {
      title: "Control de Tickets",
      href: "/admin/tickets",
      iconName: "ClipboardList",
      roles: ['ADMIN']
    },
  ];

  const sidebarItems =
    user?.role === "COMERCIO"
      ? commerceSidebarItems
      : isAdvisorRole(user?.role)
        ? isStandardAdvisor(user ?? undefined)
          ? standardAdvisorSidebarItems
          : advisorSidebarItems.filter((item) => item.href !== "/advisors" || user?.canCreateAdvisors === true)
        : defaultSidebarItems;

  return (
    <div className={cn(
      "flex flex-col bg-gradient-to-b from-sidebar to-sidebar-accent text-sidebar-foreground",
      isMobile
        ? "min-h-[100dvh] w-full"
        : "hidden h-screen w-64 border-r border-sidebar-border lg:sticky lg:top-0 lg:flex"
    )}>
      <div className={cn("flex flex-1 flex-col", isMobile ? "min-h-[100dvh]" : "h-screen")}>
      <div className="shrink-0 flex flex-col items-center border-b border-sidebar-border py-6 px-4">
        <div className="w-full max-w-[220px] px-2 py-2">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-16 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-sidebar-accent/60 p-2 shadow-[0_10px_30px_rgba(2,8,23,0.35)]">
              <Image
                src="/img/Logo_Real.jpeg"
                alt="Logo Appmototool"
                width={160}
                height={90}
                className="h-auto w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-2xl font-bold tracking-tight text-white">Appmototool</div>
              <div className="mt-1 text-sm font-medium text-slate-300">Plataforma</div>
            </div>
          </div>
        </div>
      </div>
      <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-1 p-4">
        {sidebarItems.map((item) => {
          if (isProduction && item.href === "/b2c") {
            return null;
          }
          if (
            isRestrictedSidebarItem(item) &&
            user &&
            !item.roles.includes(user.role) &&
            !(isAdvisorRole(user.role) && item.roles.some(isAdvisorRole))
          ) {
            return null;
          }

          return (
            <SidebarNavLink
              key={item.href}
              href={item.href}
              title={item.title}
              iconName={item.iconName}
            />
          );
        })}
        <SidebarAccountActions />
      </nav>
      <div className="shrink-0 border-t border-sidebar-border p-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
        <div className="flex items-center">
          <div className="ml-3 overflow-hidden">
            <p className="text-base font-semibold text-sidebar-foreground truncate">{roleLabel}</p>
            <p className="text-sm text-sidebar-foreground/85 truncate" title={displayedEmail}>{displayedEmail}</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}
