import { BadgeCheck, LayoutDashboard, ReceiptText, Settings, Store, Users, type LucideIcon } from "lucide-react";

export type HelpArticle = {
  slug: string;
  title: string;
  description: string;
  category: "General" | "Administración" | "Gestión" | "Legal";
  roles: string[];
  content: string;
  videoUrl?: string;
  relatedLinks?: { title: string; href: string }[];
  icon?: LucideIcon;
};

export const helpArticles: HelpArticle[] = [
  {
    slug: "introduccion-plataforma",
    title: "Introducción a Appmototool",
    description: "Conceptos básicos y navegación del panel principal del demo.",
    category: "General",
    roles: ["ADMIN", "OPERADOR", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI", "COMERCIO"],
    icon: LayoutDashboard,
    content: `
## Bienvenido

Este demo está enfocado en el flujo de vinculación de comercios y registro de ventas con evidencias.

- Vinculación de comercios (onboarding).
- Aprobaciones por roles (cumplimiento y gestor).
- Registro de ventas y carga de evidencias.
- Captura de GPS en evidencia de entrega.

### Primeros pasos

1. Dashboard: KPIs de comercios, pendientes y ventas con GPS.
2. Comercios: registro y carga de documentos.
3. Aprobaciones: validación y aprobación final.
4. Ventas: registro de ventas y evidencias.
`,
  },
  {
    slug: "gestion-usuarios",
    title: "Gestión de usuarios y roles (RBAC)",
    description: "Crear usuarios para el demo y asignar roles.",
    category: "Administración",
    roles: ["ADMIN"],
    icon: Users,
    content: `
## Administración de usuarios

Como admin, usted define quién puede registrar comercios, aprobar y registrar ventas.

### Roles del demo

- Admin: acceso total.
- Operador: registra comercios y carga documentos.
- Oficial de cumplimiento: valida documentos y aprueba.
- Gestor comercial: aprueba final.
- Comercio: registra ventas y carga evidencias.
`,
  },
  {
    slug: "onboarding-comercios",
    title: "Onboarding de comercios",
    description: "Registro, carga de documentos y avance por etapas.",
    category: "Gestión",
    roles: ["ADMIN", "OPERADOR", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI"],
    icon: Store,
    content: `
## Onboarding

Flujo del demo:

Registro -> Carga Docs (RUT, CCB, EEFF, Foto Fachada) -> Aprobación Oficial -> Aprobación Gestor

### Estados

- Pendiente: en proceso o esperando aprobación.
- Aprobado: habilitado para registrar ventas.
- Rechazado: requiere corrección y re-carga documental.
`,
  },
  {
    slug: "aprobaciones",
    title: "Aprobaciones (Cumplimiento y Gestor)",
    description: "Qué valida cada rol y cómo avanza la solicitud.",
    category: "Gestión",
    roles: ["ADMIN", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI"],
    icon: BadgeCheck,
    content: `
## Aprobaciones

- Oficial Cumplimiento: valida la documentación y aprueba para pasar a gestor.
- Gestor comercial: realiza la aprobación final y habilita al comercio.
`,
  },
  {
    slug: "registro-ventas",
    title: "Registro de ventas con evidencia y GPS",
    description: "Cómo registrar ventas y cumplir la validación de evidencia GPS.",
    category: "General",
    roles: ["ADMIN", "COMERCIO", "OPERADOR", "OFICIAL_CUMPLIMIENTO", "GESTOR_VANTI"],
    icon: ReceiptText,
    content: `
## Ventas y evidencia

Una venta requiere:

- Datos del cliente y producto.
- Evidencia del cliente (foto).
- Evidencia de entrega del producto con GPS (lat/long capturados en tiempo real).

Si el navegador bloquea la geolocalización, la venta no debe registrarse como válida para el demo.
`,
  },
  {
    slug: "configuracion-cuenta",
    title: "Configuración de cuenta",
    description: "Información de perfil y preferencias del demo.",
    category: "General",
    roles: ["ADMIN"],
    icon: Settings,
    content: `
## Perfil

Para mantener su cuenta segura:

1. Vaya a Configuración.
2. Revise su rol y datos.
`,
  },
];
