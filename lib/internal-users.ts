export const INTERNAL_USER_ROLES = [
  "ADMIN",
  "GESTOR_VANTI",
  "OFICIAL_CUMPLIMIENTO",
] as const;

export type InternalUserRole = (typeof INTERNAL_USER_ROLES)[number];

export const INTERNAL_USER_ROLE_OPTIONS: Array<{ value: InternalUserRole; label: string }> = [
  { value: "ADMIN", label: "Admin" },
  { value: "GESTOR_VANTI", label: "Gestor comercial" },
  { value: "OFICIAL_CUMPLIMIENTO", label: "Oficial de cumplimiento" },
];

export type InternalUserDirectoryItem = {
  id: string;
  name: string;
  email: string;
  role: InternalUserRole;
  active: boolean;
};

export function isInternalUserRole(role: string): role is InternalUserRole {
  return INTERNAL_USER_ROLES.includes(role as InternalUserRole);
}
