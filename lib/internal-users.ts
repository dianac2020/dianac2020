export const INTERNAL_USER_ROLES = [
  "ADMIN",
  "GESTOR_VANTI",
  "OFICIAL_CUMPLIMIENTO",
] as const;

export const OFFICIAL_INTERNAL_USERS = [
  {
    role: "ADMIN",
    name: "Diego Andrés",
    email: "diego.direccion@appmototool.com",
  },
  {
    role: "GESTOR_VANTI",
    name: "Paola",
    email: "paola.comercial@appmototool.com",
  },
  {
    role: "OFICIAL_CUMPLIMIENTO",
    name: "Andrea",
    email: "andrea.legal@appmototool.com",
  },
] as const;

export const OFFICIAL_INTERNAL_USER_EMAILS = OFFICIAL_INTERNAL_USERS.map((user) => user.email);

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
