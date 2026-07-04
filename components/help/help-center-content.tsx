'use client'

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  LayoutDashboard,
  ReceiptText,
  Search,
  Settings,
  Store,
  Users,
  Video,
} from "lucide-react";
import { type HelpArticle } from "@/lib/help-data";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

const iconMap = {
  dashboard: LayoutDashboard,
  users: Users,
  store: Store,
  "badge-check": BadgeCheck,
  "receipt-text": ReceiptText,
  settings: Settings,
} as const;

export function HelpCenterContent({ articles }: { articles: HelpArticle[] }) {
  const [query, setQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<HelpArticle | null>(null);

  const filteredArticles = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return articles;
    }

    return articles.filter((article) =>
      [article.title, article.description, article.category, article.content]
        .join(" ")
        .toLowerCase()
        .includes(normalized),
    );
  }, [articles, query]);

  return (
    <>
      <div className="flex flex-col space-y-8 p-8 max-w-7xl mx-auto">
        <div className="flex flex-col space-y-4 items-center text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground">
            Centro de Ayuda y Soporte
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl">
            Encuentre guías y respuestas para onboarding, seguimiento de trámites y ventas con evidencia GPS.
          </p>

          <div className="relative w-full max-w-xl mt-4">
            <Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar ayuda..."
              className="pl-10 h-12 bg-background text-foreground shadow-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          {filteredArticles.map((article) => {
            const Icon = article.icon ? iconMap[article.icon] ?? BookOpen : BookOpen;
            const hasInteractiveModal = Boolean(article.modalBlocks?.length);

            return (
              <Card key={article.slug} className="bg-card border-border hover:border-primary transition-all group overflow-hidden">
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-background border border-border flex items-center justify-center mb-4 group-hover:border-primary/50 transition-colors">
                    <Icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xl text-foreground group-hover:text-primary transition-colors">
                      {article.title}
                    </CardTitle>
                  </div>
                  <CardDescription className="text-muted-foreground mt-2 line-clamp-2">
                    {article.description}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center space-x-2 text-xs text-muted-foreground mb-2">
                    <span className="px-2 py-1 rounded-full bg-background border border-border">
                      {article.category}
                    </span>
                    {article.videoUrl && (
                      <span className="flex items-center text-primary">
                        <Video className="h-3 w-3 mr-1" /> Video
                      </span>
                    )}
                  </div>
                </CardContent>
                <CardFooter>
                  {hasInteractiveModal ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full justify-between hover:bg-muted hover:text-primary text-foreground group-hover:translate-x-1 transition-all"
                      onClick={() => setSelectedArticle(article)}
                    >
                      Leer más
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  ) : (
                    <Link href={`/help/${article.slug}`} className="w-full">
                      <Button variant="ghost" className="w-full justify-between hover:bg-muted hover:text-primary text-foreground group-hover:translate-x-1 transition-all">
                        Leer más
                        <ArrowRight className="h-4 w-4 ml-2" />
                      </Button>
                    </Link>
                  )}
                </CardFooter>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 p-8 rounded-2xl bg-gradient-to-r from-card to-background border border-border text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">¿No encuentra lo que busca?</h2>
          <p className="text-muted-foreground mb-6">Registre un ticket o contacte soporte para ajustes del demo.</p>
          <div className="flex justify-center gap-4">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
              Contactar Soporte
            </Button>
            <Button variant="outline" className="bg-transparent border-border text-foreground hover:bg-muted">
              Enviar Ticket
            </Button>
          </div>
        </div>
      </div>

      <Dialog
        open={Boolean(selectedArticle)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedArticle(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedArticle?.title}</DialogTitle>
            {selectedArticle?.modalSubtitle ? (
              <DialogDescription>{selectedArticle.modalSubtitle}</DialogDescription>
            ) : null}
          </DialogHeader>

          <div className="space-y-4 text-sm leading-6 text-foreground">
            {selectedArticle?.modalBlocks?.map((block) => (
              <div key={block.title} className="rounded-xl border border-border bg-muted/20 p-4">
                <p className="font-semibold">{block.title}</p>
                <div className="mt-2 space-y-2 text-muted-foreground">
                  {block.content.split("\n").map((line, index) => (
                    <p key={`${block.title}-${index}`}>{line}</p>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setSelectedArticle(null)}>
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
