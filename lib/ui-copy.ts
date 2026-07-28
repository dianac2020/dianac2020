import { isAdvisorRole } from "@/lib/role-access";

export const PAGE_TITLES: Record<string, string> = {
  "/overview": "Dashboard",
  "/commerces": "Comercios",
  "/tracking": "Seguimiento",
  "/approvals": "Auditoría",
  "/sales": "Comercio Aliado",
  "/my-sales": "Mis ventas",
  "/b2b": "Originación",
  "/b2c": "Portal Cliente",
  "/risk": "Riesgo",
  "/settings": "Configuración",
  "/users": "Usuarios",
  "/advisors": "Directorio y Registro de Asesores",
  "/contracts": "Contratos y Activación",
  "/financial-manager/activation-history": "Historial de Activados",
  "/avanti/dashboard": "Validación Supervisor",
  "/admin/avanti": "Control Supervisor del Contrato",
  "/help": "Ayuda y Soporte",
};

export function getPageTitle(pathname?: string | null) {
  if (!pathname) return "Appmototool";

  return (
    Object.entries(PAGE_TITLES).find(
      ([route]) => pathname === route || pathname.startsWith(`${route}/`),
    )?.[1] ?? "Appmototool"
  );
}

export function getRoleLabel(role?: string | null) {
  switch (role) {
    case "ADMIN":
      return "Admin";
    case "OPERADOR":
      return "Operador";
    case "OFICIAL_CUMPLIMIENTO":
      return "Oficial de cumplimiento";
    case "ASESOR_COMERCIAL":
      return "Asesor comercial";
    case "ALIADO_AVANTI":
      return "Supervisor de Contrato";
    case "GESTOR_FINANCIERO":
      return "Gestor financiero";
    case "COMERCIO":
      return "Comercio";
    case "CLIENTE":
      return "Cliente";
    case "ASESOR":
      return "Asesor comercial";
    default:
      return "Usuario";
  }
}

export function getPortalTitle(role?: string | null) {
  switch (role) {
    case "GESTOR_FINANCIERO":
    case "GESTOR":
      return "Gestor Financiero";
    case "ADMIN":
      return "Administrador";
    case "OPERADOR":
      return "Supervisor";
    case "ALIADO_AVANTI":
      return "Supervisor de Contrato";
    case "OFICIAL_CUMPLIMIENTO":
      return "Oficial de Cumplimiento";
    case "ASESOR":
    case "ASESOR_COMERCIAL":
      return "Asesor Comercial";
    case "COMERCIO":
      return "Comercio Aliado";
    case "CLIENTE":
      return "Cliente";
    default:
      return "Appmototool";
  }
}

export function getDisplayUserName(name?: string | null, role?: string | null) {
  const trimmedName = name?.trim();
  if (!trimmedName) return "Sin nombre";

  if (role === "ADMIN" && /^admin(?:\s+(?:m&f|appmototool))?$/i.test(trimmedName)) {
    return "Admin";
  }

  if (isAdvisorRole(role) && /^(?:asesor(?:\s+comercial)?|paola)$/i.test(trimmedName)) {
    return "Asesor comercial";
  }

  if (
    role === "ALIADO_AVANTI" &&
    /^(?:alcanos|avanti|visitas?\s+(?:alcanos|avanti)|gestor\s+(?:alcanos|avanti)|supervisor(?:\s+de)?\s+contrato)$/i.test(trimmedName)
  ) {
    return "Supervisor de Contrato";
  }

  return trimmedName;
}

