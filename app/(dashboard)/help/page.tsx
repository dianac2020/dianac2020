import { getCurrentUser } from "@/app/auth-actions";
import { helpArticles } from "@/lib/help-data";
import { HelpCenterContent } from "@/components/help/help-center-content";

export default async function HelpCenterPage() {
  const user = await getCurrentUser();

  if (!user) return null;

  const allowedArticles = helpArticles
    .filter((article) => article.roles.includes(user.role))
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

  return <HelpCenterContent articles={allowedArticles} />;
}
