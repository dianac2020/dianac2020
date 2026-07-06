import { getCurrentUser } from "@/app/auth-actions";
import prisma from "@/lib/prisma";
import { helpArticles } from "@/lib/help-data";
import { HelpCenterContent } from "@/components/help/help-center-content";
import { getLocalSupportTickets } from "@/lib/support-ticket-storage";
import { includesAllowedRole } from "@/lib/role-access";

export default async function HelpCenterPage() {
  const user = await getCurrentUser();

  if (!user) return null;

  const allowedArticles = helpArticles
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
