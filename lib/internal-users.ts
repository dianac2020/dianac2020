export const INTERNAL_USER_ROLES = [
  "ADMIN",
  "OPERADOR",
  "ASESOR_COMERCIAL",
  "ALIADO_AVANTI",
  "OFICIAL_CUMPLIMIENTO",
  "GESTOR_FINANCIERO",
] as const;

export const OFFICIAL_INTERNAL_USERS = [
  {
    role: "ADMIN",
    name: "Diego Andrés",
    email: "diego.direccion@appmototool.com",
  },
  {
    role: "ASESOR_COMERCIAL",
    name: "Paola",
    email: "paola.comercial@appmototool.com",
    canCreateAdvisors: true,
    codigoAsesor: "ASE-8122BF82",
    cedula: "1014234567",
  },
  {
    role: "ALIADO_AVANTI",
    name: "Supervisor de Contrato",
    email: "supervisor.contrato@appmototool.com",
  },
  {
    role: "OFICIAL_CUMPLIMIENTO",
    name: "Andrea",
    email: "andrea.legal@appmototool.com",
  },
  {
    role: "GESTOR_FINANCIERO",
    name: "Operaciones MF",
    email: "operaciones.mf@appmototool.com",
  },
] as const;

export const OFFICIAL_INTERNAL_USER_EMAILS = OFFICIAL_INTERNAL_USERS.map((user) => user.email);

export type InternalUserRole = (typeof INTERNAL_USER_ROLES)[number];

export const INTERNAL_USER_ROLE_OPTIONS: Array<{ value: InternalUserRole; label: string }> = [
  { value: "ADMIN", label: "Admin" },
  { value: "OPERADOR", label: "Supervisor comercial" },
  { value: "ASESOR_COMERCIAL", label: "Asesor comercial" },
  { value: "ALIADO_AVANTI", label: "Supervisor de Contrato" },
  { value: "OFICIAL_CUMPLIMIENTO", label: "Oficial de cumplimiento" },
  { value: "GESTOR_FINANCIERO", label: "Gestor financiero" },
];

export type InternalUserDirectoryItem = {
  id: string;
  name: string;
  email: string;
  role: InternalUserRole;
  active: boolean;
  canCreateAdvisors?: boolean;
};

export function isInternalUserRole(role: string): role is InternalUserRole {
  return INTERNAL_USER_ROLES.includes(role as InternalUserRole);
}

