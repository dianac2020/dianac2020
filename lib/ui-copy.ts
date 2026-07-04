export const PAGE_TITLES: Record<string, string> = {
  "/overview": "Dashboard",
  "/commerces": "Comercios",
  "/approvals": "Aprobaciones",
  "/sales": "Ventas",
  "/b2b": "Originación",
  "/b2c": "Portal Cliente",
  "/risk": "Riesgo",
  "/settings": "Configuración",
  "/users": "Usuarios",
  "/advisors": "Asesor Comercial",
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
    case "GESTOR_VANTI":
      return "Asesor comercial";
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

  if (
    role === "GESTOR_VANTI" &&
    /^(?:gestor(?:\s+(?:vanti|comercial))?|asesor(?:\s+comercial)?)$/i.test(trimmedName)
  ) {
    return "Asesor comercial";
  }

  return trimmedName;
}
