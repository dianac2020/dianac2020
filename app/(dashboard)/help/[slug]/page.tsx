import { getCurrentUser } from "@/app/auth-actions";
import { helpArticles } from "@/lib/help-data";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowLeft, PlayCircle, FileText } from "lucide-react";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import { includesAllowedRole } from "@/lib/role-access";

export default async function HelpArticlePage({ params }: { params: { slug: string } }) {
  const user = await getCurrentUser();
  const article = helpArticles.find(a => a.slug === params.slug);

  if (!article) return notFound();

  if (user && !includesAllowedRole(user.role, article.roles)) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center p-8">
        <h1 className="text-2xl font-bold text-foreground mb-4">Acceso Restringido</h1>
        <p className="text-muted-foreground mb-8">No tiene permisos para ver este contenido de ayuda.</p>
        <Link href="/help">
          <Button>Volver al Centro de Ayuda</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-8">
      <Link href="/help" className="inline-flex items-center text-muted-foreground hover:text-primary mb-8 transition-colors">
        <ArrowLeft className="h-4 w-4 mr-2" />
        Volver a Ayuda
      </Link>

      <div className="mb-10">
        <div className="flex items-center space-x-3 mb-4">
          <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm border border-primary/20">
            {article.category}
          </span>
        </div>
        <h1 className="text-4xl font-bold text-foreground mb-4">{article.title}</h1>
        <p className="text-xl text-muted-foreground">{article.description}</p>
      </div>

      {article.videoUrl && (
        <div className="mb-10 rounded-2xl overflow-hidden border border-border bg-card aspect-video flex items-center justify-center group relative cursor-pointer hover:border-primary/50 transition-colors">
          <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
          <div className="text-center z-10 p-6">
            <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform text-primary-foreground shadow-lg shadow-primary/20">
              <PlayCircle className="h-8 w-8 fill-primary-foreground text-primary-foreground" />
            </div>
            <h3 className="text-lg font-medium text-foreground">Ver Video Tutorial</h3>
            <p className="text-sm text-muted-foreground">Duración estimada: 3 min</p>
          </div>
        </div>
      )}

      <div className="prose max-w-none prose-headings:text-foreground prose-p:text-muted-foreground prose-a:text-primary prose-strong:text-foreground prose-blockquote:border-l-primary prose-blockquote:bg-muted/40 prose-blockquote:py-1 prose-blockquote:px-4 prose-blockquote:rounded-r-lg">
        <ReactMarkdown>{article.content}</ReactMarkdown>
      </div>

      <div className="mt-12 pt-8 border-t border-border">
        <h3 className="text-lg font-semibold text-foreground mb-4">Recursos Adicionales</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-card border border-border flex items-center space-x-3 hover:border-primary transition-colors cursor-pointer">
            <FileText className="h-5 w-5 text-primary" />
            <div>
              <p className="text-sm font-medium text-foreground">Manual en PDF</p>
              <p className="text-xs text-muted-foreground">Descargar versión imprimible</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
