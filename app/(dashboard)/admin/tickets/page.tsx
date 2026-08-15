import { redirect } from "next/navigation";
import prisma from "@/lib/prisma";
import { getCurrentUser } from "@/app/auth-actions";
import { TicketDetailDialog } from "@/components/admin/ticket-detail-dialog";
import { TicketResolveButton } from "@/components/admin/ticket-resolve-button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getLocalSupportTickets } from "@/lib/support-ticket-storage";
import { getRoleLabel } from "@/lib/ui-copy";
import { AlertCircle, CheckCircle2, Ticket, CircleDot } from "lucide-react";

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

function getTicketTypeBadgeProps(type: string) {
  switch (type) {
    case "TECNICA":
      return {
        label: "Técnica",
        className:
          "border-blue-200 bg-blue-100 text-blue-700 hover:bg-blue-100",
      };
    case "DOCUMENTACION_S3":
      return {
        label: "Documentación S3",
        className:
          "border-violet-200 bg-violet-100 text-violet-700 hover:bg-violet-100",
      };
    case "DATOS_COMERCIO":
      return {
        label: "Datos de Comercio",
        className:
          "border-orange-200 bg-orange-100 text-orange-700 hover:bg-orange-100",
      };
    default:
      return {
        label: type,
        className:
          "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-100",
      };
  }
}

function formatTicketStatus(status: string) {
  return status === "RESOLVED" ? "Resuelto" : "Pendiente";
}

function getTicketStatusBadgeClassName(status: string) {
  return status === "RESOLVED"
    ? "border-emerald-200 bg-emerald-100 text-emerald-700 hover:bg-emerald-100"
    : "border-amber-200 bg-amber-100 text-amber-700 hover:bg-amber-100";
}

function formatTicketDate(createdAt: Date) {
  return new Date(createdAt).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
  });
}

function getInitials(name: string) {
  if (!name) return "??";
  const clean = name.trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return clean.slice(0, 2).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function getAvatarBgForRole(role: string) {
  switch (role) {
    case "ADVISOR":
      return "bg-blue-100 text-blue-700 border-blue-200";
    case "ADMIN":
      return "bg-emerald-100 text-emerald-700 border-emerald-200";
    case "CONTRACT_SUPERVISOR":
      return "bg-violet-100 text-violet-700 border-violet-200";
    case "COMPLIANCE_OFFICER":
      return "bg-slate-100 text-slate-700 border-slate-200";
    case "FINANCIAL_MANAGER":
      return "bg-orange-100 text-orange-700 border-orange-200";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200";
  }
}

export default async function AdminTicketsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.role !== "ADMIN") {
    redirect("/overview");
  }

  const tickets =
    process.env.NODE_ENV === "production"
      ? await prisma.ticket.findMany({
          include: {
            user: {
              select: {
                name: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: {
            createdAt: "desc",
          },
        })
      : (await getLocalSupportTickets()).map((ticket) => ({
          ...ticket,
          createdAt: new Date(ticket.createdAt),
        }));

  const totalTickets = tickets.length;
  const pendingCount = tickets.filter((t) => t.status !== "RESOLVED").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;
  const pctPending = totalTickets > 0 ? Math.round((pendingCount / totalTickets) * 100) : 0;
  const pctResolved = totalTickets > 0 ? Math.round((resolvedCount / totalTickets) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Control de Tickets</h2>
        <p className="mt-2 text-muted-foreground">
          Gestiona los reportes internos enviados desde el Centro de Ayuda y Soporte.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="overflow-hidden border border-amber-200/70 bg-gradient-to-br from-amber-50 via-background to-background shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-amber-100 text-amber-700">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                  </div>
                  <p className="text-sm font-medium text-amber-800">Tickets Pendientes</p>
                </div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="text-3xl font-bold tracking-tight text-amber-800">
                    {pendingCount}
                  </span>
                  <span className="pb-1 text-xs font-medium text-amber-700/80">
                    {pctPending}% del total de radicados
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border border-emerald-200/70 bg-gradient-to-br from-emerald-50 via-background to-background shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                  </div>
                  <p className="text-sm font-medium text-emerald-800">Tickets Resueltos</p>
                </div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="text-3xl font-bold tracking-tight text-emerald-800">
                    {resolvedCount}
                  </span>
                  <span className="pb-1 text-xs font-medium text-emerald-700/80">
                    {pctResolved}% gestionados en el periodo
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border border-blue-200/70 bg-gradient-to-br from-blue-50 via-background to-background shadow-sm">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200 bg-blue-100 text-blue-700">
                    <Ticket className="h-5 w-5 shrink-0" />
                  </div>
                  <p className="text-sm font-medium text-blue-800">Total Radicados</p>
                </div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="text-3xl font-bold tracking-tight text-blue-800">
                    {totalTickets}
                  </span>
                  <span className="pb-1 text-xs font-medium text-blue-700/80">
                    Reportes en la vista actual
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Tickets Registrados
            <Badge variant="outline" className="font-semibold text-foreground/80">
              {totalTickets}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aún no hay tickets reportados por los usuarios.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {tickets.map((ticket) => {
                  const typeBadge = getTicketTypeBadgeProps(ticket.type);
                  const isPending = ticket.status !== "RESOLVED";
                  return (
                    <div
                      key={ticket.id}
                      className={`rounded-xl border border-border p-4 shadow-sm ${
                        isPending ? "bg-amber-50/50" : "bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1 font-semibold text-foreground">
                              {ticket.subject}
                            </div>
                            <TicketDetailDialog
                              subject={ticket.subject}
                              description={ticket.description}
                              createdAtLabel={formatTicketDate(ticket.createdAt)}
                              userName={ticket.user.name}
                              userEmail={ticket.user.email}
                              userRole={ticket.user.role}
                            />
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${getAvatarBgForRole(
                                ticket.user.role,
                              )}`}
                            >
                              {getInitials(ticket.user.name)}
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-medium text-foreground">
                                {ticket.user.name}
                              </div>
                              <div className="truncate text-xs text-muted-foreground">
                                {ticket.user.email} · {getRoleLabel(ticket.user.role)}
                              </div>
                            </div>
                          </div>
                        </div>
                        <Badge
                          variant="outline"
                          className={`shrink-0 px-2.5 py-1 text-xs font-semibold ${getTicketStatusBadgeClassName(
                            ticket.status,
                          )}`}
                        >
                          <span className="flex items-center gap-1.5">
                            {isPending ? (
                              <CircleDot className="h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            )}
                            {formatTicketStatus(ticket.status)}
                          </span>
                        </Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 text-sm text-muted-foreground">
                        <span>{formatTicketDate(ticket.createdAt)}</span>
                        <span>•</span>
                        <Badge
                          variant="outline"
                          className={`text-xs font-medium ${typeBadge.className}`}
                        >
                          {typeBadge.label}
                        </Badge>
                      </div>
                      <div className="mt-4">
                        <TicketResolveButton
                          ticketId={ticket.id}
                          disabled={ticket.status === "RESOLVED"}
                          variant={ticket.status === "RESOLVED" ? "outline" : "default"}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[980px]">
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50/80">
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Fecha
                      </TableHead>
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Asesor / Usuario
                      </TableHead>
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Asunto
                      </TableHead>
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Tipo de Falla
                      </TableHead>
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Estado
                      </TableHead>
                      <TableHead className="py-4 text-sm font-semibold text-foreground">
                        Acción
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tickets.map((ticket) => {
                      const typeBadge = getTicketTypeBadgeProps(ticket.type);
                      const isPending = ticket.status !== "RESOLVED";
                      return (
                        <TableRow
                          key={ticket.id}
                          className={`hover:bg-slate-50 ${
                            isPending ? "bg-amber-50/50 hover:bg-amber-50" : ""
                          }`}
                        >
                          <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                            {formatTicketDate(ticket.createdAt)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${getAvatarBgForRole(
                                  ticket.user.role,
                                )}`}
                              >
                                {getInitials(ticket.user.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate font-medium text-foreground">
                                  {ticket.user.name}
                                </div>
                                <div className="mt-0.5 truncate text-xs text-muted-foreground">
                                  {ticket.user.email} · {getRoleLabel(ticket.user.role)}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex max-w-md items-start gap-2">
                              <div className="min-w-0 flex-1 font-medium leading-5 text-foreground">
                                {ticket.subject}
                              </div>
                              <TicketDetailDialog
                                subject={ticket.subject}
                                description={ticket.description}
                                createdAtLabel={formatTicketDate(ticket.createdAt)}
                                userName={ticket.user.name}
                                userEmail={ticket.user.email}
                                userRole={ticket.user.role}
                              />
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`text-xs font-semibold ${typeBadge.className}`}
                            >
                              {typeBadge.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`px-2.5 py-1 text-xs font-semibold ${getTicketStatusBadgeClassName(
                                ticket.status,
                              )}`}
                            >
                              <span className="flex items-center gap-1.5">
                                {isPending ? (
                                  <CircleDot className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                )}
                                {formatTicketStatus(ticket.status)}
                              </span>
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <TicketResolveButton
                              ticketId={ticket.id}
                              disabled={ticket.status === "RESOLVED"}
                              variant={ticket.status === "RESOLVED" ? "outline" : "default"}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
