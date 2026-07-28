import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { helpArticles } from "@/lib/help-data";
import { HelpCenterContent } from "@/components/help/help-center-content";
import { getLocalSupportTickets } from "@/lib/support-ticket-storage";
import { includesAllowedRole, isStandardAdvisor } from "@/lib/role-access";
import { redirect } from "next/navigation";

function getCommerceHelpArticles() {
  return [
    {
      slug: "introduccion-plataforma",
      title: "Introducción a Appmototool",
      description: "Guía general de bienvenida y navegación por tu panel de comercio aliado.",
      category: "General" as const,
      roles: ["COMERCIO"],
      content:
        "¡Bienvenido a tu portal de Comercio Aliado! Desde este panel podrás gestionar tu operación diaria de manera ágil y segura. En la barra lateral encontrarás tu Historial de Ventas para hacer seguimiento en tiempo real al estado de cada trámite, y el acceso directo para registrar nuevas colocaciones. Recuerda revisar tus alertas periódicamente.",
      icon: "dashboard" as const,
      modalTitle: "Introducción a Appmototool",
      modalBlocks: [
        {
          title: "",
          content:
            "¡Bienvenido a tu portal de Comercio Aliado! Desde este panel podrás gestionar tu operación diaria de manera ágil y segura. En la barra lateral encontrarás tu Historial de Ventas para hacer seguimiento en tiempo real al estado de cada trámite, y el acceso directo para registrar nuevas colocaciones. Recuerda revisar tus alertas periódicamente.",
        },
      ],
    },
    {
      slug: "registro-ventas",
      title: "Registro de ventas con evidencia y GPS",
      description:
        "Instructivo paso a paso para el cargue correcto de soportes obligatorios y validación de ubicación.",
      category: "General" as const,
      roles: ["COMERCIO"],
      content:
        "Para garantizar la seguridad de cada operación, el sistema requiere de forma obligatoria el cargue de tres evidencias fotográficas: 1) Copia nítida de la cédula del cliente, 2) Foto del cliente en el punto de venta, y 3) Foto de la entrega del producto (televisor, calentador, etc.). Adicionalmente, el sistema solicitará permisos de geolocalización (GPS) en el navegador para registrar las coordenadas exactas del establecimiento al momento de la venta como medida de prevención de fraude.",
      icon: "receipt-text" as const,
      modalTitle: "Registro de ventas con evidencia y GPS",
      modalBlocks: [
        {
          title: "",
          content:
            "Para garantizar la seguridad de cada operación, el sistema requiere de forma obligatoria el cargue de tres evidencias fotográficas: 1) Copia nítida de la cédula del cliente, 2) Foto del cliente en el punto de venta, y 3) Foto de la entrega del producto (televisor, calentador, etc.). Adicionalmente, el sistema solicitará permisos de geolocalización (GPS) en el navegador para registrar las coordenadas exactas del establecimiento al momento de la venta como medida de prevención de fraude.",
        },
      ],
    },
  ];
}

export default async function HelpCenterPage() {
  const user = await getCurrentUser();

  if (!user) return null;
  if (isStandardAdvisor(user)) {
    redirect("/commerces");
  }

  const allowedArticles =
    user.role === "COMERCIO"
      ? getCommerceHelpArticles()
      : helpArticles
          .filter((article) => includesAllowedRole(user.role, article.roles))
          .map((article) => ({
            slug: article.slug,
            title: article.title,
            description: article.description,
            category: article.category,
            roles: [...article.roles],
            content: article.content,
            videoUrl: article.videoUrl,
            relatedLinks: article.relatedLinks?.map((link) => ({ ...link })),
            icon: article.icon,
            modalTitle: article.modalTitle,
            modalSubtitle: article.modalSubtitle,
            modalBlocks: article.modalBlocks?.map((block) => ({ ...block })),
          }));

  const myTickets =
    process.env.NODE_ENV === "production"
      ? await prisma.ticket.findMany({
          where: {
            userId: user.id,
          },
          orderBy: {
            createdAt: "desc",
          },
          select: {
            id: true,
            type: true,
            subject: true,
            status: true,
            createdAt: true,
          },
        })
      : (await getLocalSupportTickets())
          .filter((ticket) => ticket.userId === user.id)
          .map((ticket) => ({
            id: ticket.id,
            type: ticket.type,
            subject: ticket.subject,
            status: ticket.status,
            createdAt: new Date(ticket.createdAt),
          }));

  return (
    <HelpCenterContent
      articles={allowedArticles}
      myTickets={myTickets.map((ticket) => ({
        ...ticket,
        createdAt: ticket.createdAt.toISOString(),
      }))}
      currentUser={{
        name: user.name,
        email: user.email,
        role: user.role,
      }}
    />
  );
}
