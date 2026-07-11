import { isAdvisorRole } from "@/lib/role-access";

export const PAGE_TITLES: Record<string, string> = {
  "/overview": "Dashboard",
  "/commerces": "Comercios",
  "/tracking": "Seguimiento",
  "/approvals": "Aprobaciones",
  "/sales": "Comercio Aliado",
  "/b2b": "Originación",
  "/b2c": "Portal Cliente",
  "/risk": "Riesgo",
  "/settings": "Configuración",
  "/users": "Usuarios",
  "/advisors": "Asesor Comercial",
  "/contracts": "Contratos y Activación",
  "/avanti/dashboard": "Validación en Campo Alcanos",
  "/admin/avanti": "Control Alcanos",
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
      return "Aliado externo Alcanos";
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
    /^(?:alcanos|avanti|visitas?\s+(?:alcanos|avanti)|gestor\s+(?:alcanos|avanti))$/i.test(trimmedName)
  ) {
    return "Aliado externo Alcanos";
  }

  return trimmedName;
}

