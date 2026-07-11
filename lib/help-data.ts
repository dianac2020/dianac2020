import { ADVISOR_COMPATIBLE_ROLES } from "@/lib/role-access";

export type HelpArticle = {
  slug: string;
  title: string;
  description: string;
  category: "General" | "Administración" | "Gestión" | "Legal";
  roles: string[];
  content: string;
  videoUrl?: string;
  relatedLinks?: { title: string; href: string }[];
  icon?: "dashboard" | "users" | "store" | "badge-check" | "receipt-text" | "settings";
  modalTitle?: string;
  modalSubtitle?: string;
  modalBlocks?: { title: string; content: string }[];
};

export const helpArticles: HelpArticle[] = [
  {
    slug: "introduccion-plataforma",
    title: "Introducción a Appmototool",
    description: "Conceptos básicos y navegación del panel principal del demo.",
    category: "General",
    roles: ["ADMIN", "OPERADOR", ...ADVISOR_COMPATIBLE_ROLES, "ALIADO_AVANTI", "OFICIAL_CUMPLIMIENTO", "GESTOR_FINANCIERO", "COMERCIO"],
    icon: "dashboard",
    modalSubtitle: "Reglas básicas de navegación y propósito comercial de la plataforma para el equipo en calle.",
    modalBlocks: [
      {
        title: "Propósito de la Aplicación",
        content:
          "Potenciar la vinculación de comercios y empresas aliadas de manera digital, agilizando el flujo desde la prospección en calle hasta la habilitación del servicio de financiación.",
      },
      {
        title: "Roles en el Ecosistema",
        content:
          "Como Asesor Comercial, tu rol principal es buscar y radicar comercios. La aplicación conecta tu gestión con el Gestor Jurídico (Cumplimiento de PMD), los verificadores externos (Alcanos) y el área de contratos (MF) para asegurar un proceso unificado.",
      },
      {
        title: "Gestión del Dashboard",
        content:
          "El panel principal muestra exclusivamente tu rendimiento individual en tiempo real. Podrás consultar el total de comercios que has registrado, los trámites que tienes pendientes de subsanar y el acumulado de tus comisiones comerciales.",
      },
    ],
    content: `
## Bienvenido

Este demo está enfocado en el flujo de vinculación de comercios y registro de ventas con evidencias.

- Vinculación de comercios (onboarding).
- Aprobaciones por roles (cumplimiento y asesor comercial).
- Registro de ventas y carga de evidencias.
- Captura de GPS en evidencia de entrega.

### Primeros pasos

1. Dashboard: KPIs filtrados por la gestión del asesor o del rol activo.
2. Comercios: radicación de empresas y carga del expediente obligatorio.
3. Aprobaciones: seguimiento del trámite o validación jurídica según el rol.
4. Ventas: registro de ventas y evidencias.
`,
  },
  {
    slug: "gestion-usuarios",
    title: "Gestión de usuarios y roles (RBAC)",
    description: "Crear usuarios internos del sistema y asignar roles operativos.",
    category: "Administración",
    roles: ["ADMIN"],
    icon: "users",
    modalTitle: "Directorio y Permisos de Personal Interno",
    modalBlocks: [
      {
        title: "",
        content:
          "- Administrador: Acceso total de lectura, escritura, edición y configuración global de comisiones del negocio.\n- Oficial de Cumplimiento (Abogada Andrea): Módulo legal exclusivo para auditar la documentación obligatoria de los comercios (RUT, Cámara de Comercio, Estados Financieros) y emitir las cartas de aprobación o rechazo.\n- Gestor Financiero (Operaciones MF): Encargado de la creación de los contratos de prestación de servicios, asignación de códigos y dispersión de fondos.\n- Aliado Externo (Personal de Avanti): Perfil técnico asignado para realizar las visitas de validación en campo de los locales comerciales aprobados.",
      },
    ],
    content: `
## Administración de usuarios

Como admin, usted define quién puede registrar comercios, aprobar y registrar ventas.

### Roles del demo

- Admin: acceso total.
- Operador: registra comercios y carga documentos.
- Oficial de cumplimiento: valida documentos y aprueba.
- Asesor comercial: radica comercios y hace seguimiento del trámite.
- Comercio: registra ventas y carga evidencias.
`,
  },
  {
    slug: "onboarding-comercios",
    title: "Onboarding de comercios",
    description: "Registro, carga de documentos y avance por etapas.",
    category: "Gestión",
    roles: ["ADMIN", "OPERADOR", ...ADVISOR_COMPATIBLE_ROLES, "ALIADO_AVANTI", "OFICIAL_CUMPLIMIENTO", "GESTOR_FINANCIERO"],
    icon: "store",
    modalSubtitle: "Proceso obligatorio de registro, captura de datos y carga de expedientes digitales en AWS S3.",
    modalBlocks: [
      {
        title: "Datos Básicos del Comercio",
        content:
          "Para iniciar la radicación en el formulario, es indispensable ingresar tu Código de Asesor activo, seguido de la Razón Social, NIT/Cédula, Actividad Económica exacta y el Tipo de Producto que el comercio planea vender bajo financiación.",
      },
      {
        title: "Los 6 Documentos Obligatorios (Bloqueantes)",
        content:
          "El sistema no habilitará el botón de envío hasta que se hayan cargado correctamente en S3 los siguientes documentos legales actualizados: 1. Cámara de Comercio, 2. RUT, 3. Declaración Juramentada, 4. Autorización de consulta/tratamiento de datos, 5. Copia de cédula del Representante Legal, y 6. Estados Financieros.",
      },
      {
        title: "Soportes Opcionales",
        content:
          'Se dispone de un campo opcional para adjuntar la "Foto de la Fachada del Comercio". Si cuentas con ella en tu visita de calle, anéxala para robustecer el expediente inicial; sin embargo, no bloqueará tu radicación si decides aportarla después.',
      },
    ],
    content: `
## Onboarding

Flujo del demo:

Registro -> Carga de 6 documentos obligatorios -> Validacion Juridica -> Visita Tecnica Alcanos -> Creacion de Contrato MF

### Estados

- Pendiente: en proceso o esperando aprobación.
- Aprobado: habilitado para registrar ventas.
- Rechazado: requiere corrección y re-carga documental.
`,
  },
  {
    slug: "aprobaciones",
    title: "Seguimiento del trámite y cumplimiento",
    description: "Qué valida Cumplimiento y cómo consulta el asesor el avance del expediente.",
    category: "Gestión",
    roles: ["ADMIN", ...ADVISOR_COMPATIBLE_ROLES, "ALIADO_AVANTI", "OFICIAL_CUMPLIMIENTO", "GESTOR_FINANCIERO"],
    icon: "badge-check",
    modalSubtitle: "Ciclo de aprobación por etapas y reglas del modelo de corresponsabilidad financiera.",
    modalBlocks: [
      {
        title: "Etapa 1 - Validación Jurídica (Cumplimiento PMD)",
        content:
          "Una vez envías el formulario, el Gestor Jurídico (Abogada Andrea) recibe una alerta automática. Ella revisa la legalidad de los documentos y genera formalmente la carta de aprobación o negación. Si es negado por riesgos legales, el proceso del comercio finaliza de inmediato.",
      },
      {
        title: "Etapas 2 y 3 - Visita de Alcanos y Contratación MF",
        content:
          "Si cumplimiento aprueba, el caso pasa a Alcanos, cuyo gestor visitará el local físico para validar su existencia y experiencia mediante un formulario en sitio. Si Alcanos da el visto bueno, pasa a MF para la firma del contrato de prestación de servicios y la creación del usuario definitivo del comercio.",
      },
      {
        title: "Esquema de Comisiones del Negocio",
        content:
          "Recuerda las bases financieras pactadas en el convenio: MF cobra al comercio una comisión del 10% por financiar el valor de los productos (el comercio recibe el 900.000 de cada 1.000.000 financiado). De ese porcentaje, Alcanos cobra a MF un 5% por la operación en terreno y uso de plataforma, dejando un 5% neto de gestión para MF.",
      },
    ],
    content: `
## Seguimiento del trámite

- Oficial Cumplimiento: valida la documentacion y aprueba para pasar a visita de Alcanos.
- Asesor comercial: solo radica el expediente y consulta el estado del trámite.
- Aliado externo Alcanos: realiza la validacion en campo y decide si el caso avanza a MF.
- Si el expediente es rechazado, debe revisar observaciones y volver a subsanar documentos.
`,
  },
  {
    slug: "registro-ventas",
    title: "Registro de ventas con evidencia y GPS",
    description: "Cómo registrar ventas y cumplir la validación de evidencia GPS.",
    category: "General",
    roles: ["ADMIN", "COMERCIO", "OPERADOR", ...ADVISOR_COMPATIBLE_ROLES, "OFICIAL_CUMPLIMIENTO", "ALIADO_AVANTI"],
    icon: "receipt-text",
    modalSubtitle: "Reglas obligatorias para activar el proceso de alertas y proteger el flujo comercial.",
    modalBlocks: [
      {
        title: "Soportes obligatorios por cada venta",
        content:
          "Foto del cliente o comprador en el momento de la gestión.\nFoto del producto entregado, ya sea en tienda o a domicilio.\nEvidencia GPS capturada en tiempo real para la entrega del producto.",
      },
      {
        title: "Control antifraude",
        content:
          "Si falta la foto del cliente, la foto del producto o la geolocalización, la venta no debe cerrarse como válida. Ese incumplimiento activa el proceso de alertas por correo para auditoría y revisión operativa.",
      },
      {
        title: "Recordatorio operativo para el asesor",
        content:
          "La evidencia completa es obligatoria incluso cuando la entrega se hace en tienda. No se deben registrar ventas sin soportes completos porque se rompe la trazabilidad del negocio.",
      },
    ],
    content: `
## Ventas y evidencia

Una venta requiere:

- Datos del cliente y producto.
- Foto del cliente o comprador.
- Foto del producto entregado, ya sea en tienda o a domicilio.
- Evidencia de entrega con GPS (lat/long capturados en tiempo real).

Si falta la foto del cliente, la foto del producto o la geolocalización, la venta no debe registrarse como válida y se activa el proceso de alertas por correo para revisión antifraude.
`,
  },
  {
    slug: "configuracion-cuenta",
    title: "Configuración de cuenta",
    description: "Información de perfil de administración y preferencias del sistema.",
    category: "General",
    roles: ["ADMIN"],
    icon: "settings",
    modalTitle: "Preferencias del Sistema y Credenciales",
    modalBlocks: [
      {
        title: "",
        content:
          "- Seguridad de la Cuenta: Actualización periódica de contraseñas bajo políticas de encriptación fuerte.\n- Credenciales de Notificación: Monitoreo del correo corporativo emisor (diego.direccion@appmototool.com) desde el cual se disparan las alertas transaccionales automáticas a los comercios y clientes finales al registrarse una venta.",
      },
    ],
    content: `
## Perfil

Para mantener su cuenta segura:

1. Vaya a Configuración.
2. Revise su rol y datos.
`,
  },
];

