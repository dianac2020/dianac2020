export const ADVISOR_COMPATIBLE_ROLES = ["ASESOR", "ASESOR_COMERCIAL"] as const;

export function isAdvisorRole(role?: string | null) {
  return ADVISOR_COMPATIBLE_ROLES.includes(role as (typeof ADVISOR_COMPATIBLE_ROLES)[number]);
}

export function isAdvisorLeader(user?: { role?: string | null; canCreateAdvisors?: boolean | null }) {
  return isAdvisorRole(user?.role) && user?.canCreateAdvisors === true;
}

export function isStandardAdvisor(user?: { role?: string | null; canCreateAdvisors?: boolean | null }) {
  return isAdvisorRole(user?.role) && user?.canCreateAdvisors !== true;
}

export function isAvantiRole(role?: string | null) {
  return role === "ALIADO_AVANTI";
}

export function matchesAllowedRole(userRole: string, allowedRole: string) {
  if (userRole === allowedRole) {
    return true;
  }

  if (isAdvisorRole(userRole) && isAdvisorRole(allowedRole)) {
    return true;
  }

  return false;
}

export function includesAllowedRole(userRole: string, allowedRoles: string[]) {
  return allowedRoles.some((allowedRole) => matchesAllowedRole(userRole, allowedRole));
}
