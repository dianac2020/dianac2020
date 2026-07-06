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

function formatTicketDate(createdAt: Date) {
  return new Date(createdAt).toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
  });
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight text-foreground">Control de Tickets</h2>
        <p className="mt-2 text-muted-foreground">
          Gestiona los reportes internos enviados desde el Centro de Ayuda y Soporte.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tickets Registrados</CardTitle>
        </CardHeader>
        <CardContent>
          {tickets.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-sm text-muted-foreground">
              Aún no hay tickets reportados por los usuarios.
            </div>
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {tickets.map((ticket) => (
                  <div key={ticket.id} className="rounded-xl border border-border bg-background p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1 font-semibold text-foreground">{ticket.subject}</div>
                          <TicketDetailDialog
                            subject={ticket.subject}
                            description={ticket.description}
                            createdAtLabel={formatTicketDate(ticket.createdAt)}
                            userName={ticket.user.name}
                            userEmail={ticket.user.email}
                            userRole={ticket.user.role}
                          />
                        </div>
                        <div className="mt-1 text-sm font-medium text-foreground">
                          {ticket.user.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {ticket.user.email} · {getRoleLabel(ticket.user.role)}
                        </div>
                      </div>
                      <Badge variant="outline" className={getTicketStatusClassName(ticket.status)}>
                        {formatTicketStatus(ticket.status)}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-sm text-muted-foreground">
                      <span>{formatTicketDate(ticket.createdAt)}</span>
                      <span>•</span>
                      <span>{formatTicketType(ticket.type)}</span>
                    </div>
                    <div className="mt-4">
                      <TicketResolveButton ticketId={ticket.id} disabled={ticket.status === "RESOLVED"} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table className="min-w-[980px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Asesor / Usuario</TableHead>
                      <TableHead>Asunto</TableHead>
                      <TableHead>Tipo de Falla</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tickets.map((ticket) => (
                      <TableRow key={ticket.id}>
                        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                          {formatTicketDate(ticket.createdAt)}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-foreground">{ticket.user.name}</div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {ticket.user.email} · {getRoleLabel(ticket.user.role)}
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
                        <TableCell className="text-sm text-muted-foreground">{formatTicketType(ticket.type)}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={getTicketStatusClassName(ticket.status)}>
                            {formatTicketStatus(ticket.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <TicketResolveButton ticketId={ticket.id} disabled={ticket.status === "RESOLVED"} />
                        </TableCell>
                      </TableRow>
                    ))}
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
