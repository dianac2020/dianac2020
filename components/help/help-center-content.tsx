'use client'

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  LayoutDashboard,
  MessageCircle,
  Phone,
  ReceiptText,
  Search,
  Settings,
  Store,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { submitSupportTicket } from "@/app/actions";
import { type HelpArticle } from "@/lib/help-data";
import { getRoleLabel } from "@/lib/ui-copy";
import { Badge } from "@/components/ui/badge";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const iconMap = {
  dashboard: LayoutDashboard,
  users: Users,
  store: Store,
  "badge-check": BadgeCheck,
  "receipt-text": ReceiptText,
  settings: Settings,
} as const;

type SupportTicketHistoryItem = {
  id: string;
  type: string;
  subject: string;
  status: "PENDING" | "RESOLVED" | string;
  createdAt: string;
};

function formatTicketType(type: string) {
  switch (type) {
    case "TECNICA":
      return "Técnica";
    case "DOCUMENTACION_S3":
      return "Documentación S3";
    case "DATOS_COMERCIO":
      return "Datos de Comercio";
    default:
      return type;
  }
}

function formatTicketStatus(status: string) {
  return status === "RESOLVED" ? "Resuelto" : "Pendiente";
}

function getTicketStatusClassName(status: string) {
  return status === "RESOLVED"
    ? "border-emerald-200 bg-emerald-100 text-emerald-700"
    : "border-amber-200 bg-amber-100 text-amber-700";
}

export function HelpCenterContent({
  articles,
  myTickets,
  currentUser,
}: {
  articles: HelpArticle[];
  myTickets: SupportTicketHistoryItem[];
  currentUser: { name: string; email: string; role: string };
}) {
  const router = useRouter();
  const isAdmin = currentUser.role === "ADMIN";
  const canSubmitTickets = !isAdmin;
  const [query, setQuery] = useState("");
  const [selectedArticle, setSelectedArticle] = useState<HelpArticle | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketType, setTicketType] = useState("");
  const hasPendingTickets = !isAdmin && myTickets.some((ticket) => ticket.status !== "RESOLVED");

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

  useEffect(() => {
    if (!hasPendingTickets) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 15000);

    const handleFocus = () => router.refresh();
    window.addEventListener("focus", handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
    };
  }, [hasPendingTickets, router]);

  async function handleTicketSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTicketLoading(true);
    const form = event.currentTarget;

    try {
      const formData = new FormData(form);
      const result = await submitSupportTicket(formData);

      if (!result.success) {
        throw new Error(result.error);
      }

      toast.success("El reporte de soporte fue enviado correctamente");
      setIsTicketModalOpen(false);
      setTicketType("");
      form.reset();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo enviar el ticket");
    } finally {
      setTicketLoading(false);
    }
  }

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
          {isAdmin ? (
            <>
              <h2 className="text-2xl font-bold text-foreground mb-4">
                ¿No encuentra lo que busca o requiere soporte inmediato?
              </h2>
              <p className="text-muted-foreground mb-6">
                Como administrador, si detecta una contingencia crítica en la operación o una falla en el sistema que
                requiera atención prioritaria, comuníquese directamente con los canales de asistencia inmediata.
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3">
                <Button
                  asChild
                  className="bg-green-600 text-white hover:bg-green-700"
                >
                  <a href="https://wa.me/573001112233" target="_blank" rel="noopener noreferrer">
                    Contactar por WhatsApp
                  </a>
                </Button>
                <Button
                  asChild
                  className="bg-sky-600 text-white hover:bg-sky-700"
                >
                  <a href="tel:+573001112233">
                    Llamar a Soporte
                  </a>
                </Button>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-bold text-foreground mb-4">¿No encuentra lo que busca?</h2>
              <p className="text-muted-foreground mb-6">Registre un ticket o contacte soporte para asistencia operativa.</p>
              <div className="flex flex-wrap justify-center gap-4">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
                      Contactar Soporte
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-64">
                    <DropdownMenuItem
                      onSelect={() => window.open("https://wa.me/573001112233", "_blank", "noopener,noreferrer")}
                    >
                      <MessageCircle className="h-4 w-4 text-green-600" />
                      WhatsApp Soporte
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => (window.location.href = "tel:+573001112233")}>
                      <Phone className="h-4 w-4 text-sky-600" />
                      Línea de Atención
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  type="button"
                  className="rounded-lg border-0 bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-none transition-colors duration-200 hover:bg-emerald-700"
                  onClick={() => setIsTicketModalOpen(true)}
                >
                  Enviar Ticket
                </Button>
              </div>
            </>
          )}
        </div>

        {!isAdmin ? (
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-2xl font-bold text-foreground">Historial de mis Requerimientos</h2>
                <p className="text-sm text-muted-foreground">
                  Consulta el estado actual de los tickets reportados desde tu sesión.
                </p>
              </div>
              {hasPendingTickets ? (
                <p className="text-xs text-muted-foreground">
                  Esta vista se actualiza automáticamente mientras tengas tickets pendientes.
                </p>
              ) : null}
            </div>

            {myTickets.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
                Aún no has reportado requerimientos desde este usuario.
              </div>
            ) : (
              <>
                <div className="mt-6 space-y-3 md:hidden">
                  {myTickets.map((ticket) => (
                    <div key={ticket.id} className="rounded-xl border border-border bg-background p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{ticket.subject}</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {formatTicketType(ticket.type)}
                          </p>
                        </div>
                        <Badge variant="outline" className={getTicketStatusClassName(ticket.status)}>
                          {formatTicketStatus(ticket.status)}
                        </Badge>
                      </div>
                      <p className="mt-3 text-sm text-muted-foreground">
                        {new Intl.DateTimeFormat("es-CO", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(new Date(ticket.createdAt))}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-6 hidden overflow-x-auto md:block">
                  <table className="min-w-full border-separate border-spacing-y-2">
                    <thead>
                      <tr className="text-left text-sm text-muted-foreground">
                        <th className="px-3 py-2 font-medium">Fecha</th>
                        <th className="px-3 py-2 font-medium">Asunto</th>
                        <th className="px-3 py-2 font-medium">Tipo de Falla</th>
                        <th className="px-3 py-2 font-medium">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myTickets.map((ticket) => (
                        <tr key={ticket.id} className="rounded-xl border border-border bg-background shadow-sm">
                          <td className="rounded-l-xl px-3 py-4 text-sm text-muted-foreground">
                            {new Intl.DateTimeFormat("es-CO", {
                              dateStyle: "medium",
                              timeStyle: "short",
                            }).format(new Date(ticket.createdAt))}
                          </td>
                          <td className="px-3 py-4 text-sm font-medium text-foreground">{ticket.subject}</td>
                          <td className="px-3 py-4 text-sm text-muted-foreground">
                            {formatTicketType(ticket.type)}
                          </td>
                          <td className="rounded-r-xl px-3 py-4">
                            <Badge variant="outline" className={getTicketStatusClassName(ticket.status)}>
                              {formatTicketStatus(ticket.status)}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : null}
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
            <DialogTitle>{selectedArticle?.modalTitle ?? selectedArticle?.title}</DialogTitle>
            {selectedArticle?.modalSubtitle ? (
              <DialogDescription>{selectedArticle.modalSubtitle}</DialogDescription>
            ) : null}
          </DialogHeader>

          <div className="space-y-4 text-sm leading-6 text-foreground">
            {selectedArticle?.modalBlocks?.map((block) => (
              <div key={block.title} className="rounded-xl border border-border bg-muted/20 p-4">
                {block.title.trim().length ? <p className="font-semibold">{block.title}</p> : null}
                <div className={block.title.trim().length ? "mt-2 space-y-2 text-muted-foreground" : "space-y-2 text-muted-foreground"}>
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

      {canSubmitTickets ? (
        <Dialog
          open={isTicketModalOpen}
          onOpenChange={(open) => {
            setIsTicketModalOpen(open);
            if (!open) {
              setTicketType("");
            }
          }}
        >
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Reportar una Falla o Ajuste</DialogTitle>
              <DialogDescription>
                El sistema enviará el reporte con los datos de tu sesión activa para facilitar el seguimiento.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleTicketSubmit} className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/20 p-4 text-left">
                <p className="font-semibold text-foreground">{currentUser.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">{currentUser.email}</p>
                <p className="mt-1 text-sm text-muted-foreground">Rol activo: {getRoleLabel(currentUser.role)}</p>
              </div>
              <input type="hidden" name="type" value={ticketType} />
              <div className="space-y-2 text-left">
                <label className="text-sm font-medium text-foreground">Tipo de Falla</label>
                <Select value={ticketType} onValueChange={setTicketType}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Seleccione el tipo de falla" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="TECNICA">Técnica</SelectItem>
                    <SelectItem value="DOCUMENTACION_S3">Documentación S3</SelectItem>
                    <SelectItem value="DATOS_COMERCIO">Datos de Comercio</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Input
                name="subject"
                placeholder="Asunto del requerimiento"
                maxLength={160}
                required
              />
              <textarea
                name="description"
                placeholder="Descripción detallada de la falla o ajuste"
                className="min-h-32 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
                maxLength={4000}
                required
              />

              <DialogFooter>
                <Button type="submit" disabled={ticketLoading}>
                  {ticketLoading ? "Enviando..." : "Enviar Reporte"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );
}
