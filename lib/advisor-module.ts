export const ADVISOR_MODULE_KEY = "advisor-commercial";

export const ADVISOR_DIRECTORY_ACTION_KEY = `${ADVISOR_MODULE_KEY}:manage-advisors`;
export const ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY = `${ADVISOR_MODULE_KEY}:view-general-documents`;

export const ADVISOR_PERMISSION_ROLE_DEFINITIONS = [
  {
    role: "OPERADOR",
    roleLabel: "Supervisor Comercial",
    roleDescription: "Paola o liderazgo comercial con delegaciones administrativas transversales.",
  },
  {
    role: "ASESOR_COMERCIAL",
    roleLabel: "Asesor Comercial",
    roleDescription: "Equipo de calle con funciones nativas del alta comercial y el expediente inicial.",
  },
  {
    role: "OFICIAL_CUMPLIMIENTO",
    roleLabel: "Oficial de Cumplimiento",
    roleDescription: "Auditoria juridica y revision de expedientes dentro del flujo legal nativo.",
  },
  {
    role: "GESTOR_FINANCIERO",
    roleLabel: "Gestor Financiero",
    roleDescription: "Operaciones MF con funciones nativas sobre contrato, activacion y comisiones.",
  },
] as const;

export const ADVISOR_PERMISSION_ACTION_DEFINITIONS = [
  {
    actionKey: ADVISOR_DIRECTORY_ACTION_KEY,
    actionLabel: "Permitir Crear y Administrar Asesores Comerciales",
    actionDescription:
      "Especialmente pensado para delegar a Paola o a un Supervisor Comercial la gestion operativa del directorio y el boton Registrar otro asesor.",
  },
  {
    actionKey: ADVISOR_GENERAL_DOCUMENTS_ACTION_KEY,
    actionLabel: "Permitir Visualizacion de Documentacion General (Solo Lectura)",
    actionDescription:
      "Permite auditar expedientes y abrir la documentacion general sin alterar el flujo legal nativo ni editar asesores.",
  },
] as const;

export const ADVISOR_PERMISSION_ROLE_KEYS = ADVISOR_PERMISSION_ROLE_DEFINITIONS.map(
  (permission) => permission.role,
);
export const ADVISOR_PERMISSION_ACTION_KEYS = ADVISOR_PERMISSION_ACTION_DEFINITIONS.map(
  (permission) => permission.actionKey,
);

export type AdvisorPermissionRoleDefinition = (typeof ADVISOR_PERMISSION_ROLE_DEFINITIONS)[number];
export type AdvisorPermissionActionDefinition = (typeof ADVISOR_PERMISSION_ACTION_DEFINITIONS)[number];
export type AdvisorPermissionRoleKey = (typeof ADVISOR_PERMISSION_ROLE_DEFINITIONS)[number]["role"];
export type AdvisorPermissionActionKey = (typeof ADVISOR_PERMISSION_ACTION_DEFINITIONS)[number]["actionKey"];
export type AdvisorPermissionSelection = {
  role: AdvisorPermissionRoleKey;
  roleLabel: string;
  roleDescription: string;
  enabledActionKeys: AdvisorPermissionActionKey[];
};

export const ADVISOR_DOCUMENT_DEFINITIONS = [
  { key: "CAMARA_COMERCIO", label: "Camara de Comercio" },
  { key: "RUT", label: "RUT" },
  { key: "DECLARACION_JURAMENTADA", label: "Declaracion Juramentada" },
  { key: "AUTORIZACION_CONSULTA", label: "Autorizacion tratamiento de datos" },
  { key: "CEDULA_REPRESENTANTE", label: "Cedula del Representante" },
  { key: "ESTADOS_FINANCIEROS", label: "Estados Financieros" },
  { key: "FOTO_FACHADA", label: "Foto de Fachada", optional: true },
] as const;

export type AdvisorDocumentKey = (typeof ADVISOR_DOCUMENT_DEFINITIONS)[number]["key"];
