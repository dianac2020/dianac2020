import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export type DevelopmentTicketRecord = {
  id: string;
  userId: string;
  type: string;
  subject: string;
  description: string;
  status: "PENDING" | "RESOLVED";
  createdAt: string;
  updatedAt: string;
  user: {
    name: string;
    email: string;
    role: string;
  };
};

const SUPPORT_TICKETS_PATH = path.join(process.cwd(), "storage", "support-tickets", "tickets.json");

async function readLocalSupportTickets() {
  try {
    const content = await readFile(SUPPORT_TICKETS_PATH, "utf8");
    return JSON.parse(content) as DevelopmentTicketRecord[];
  } catch {
    return [];
  }
}

async function writeLocalSupportTickets(tickets: DevelopmentTicketRecord[]) {
  await mkdir(path.dirname(SUPPORT_TICKETS_PATH), { recursive: true });
  await writeFile(SUPPORT_TICKETS_PATH, JSON.stringify(tickets, null, 2), "utf8");
}

export async function saveLocalSupportTicket(
  input: Omit<DevelopmentTicketRecord, "id" | "status" | "createdAt" | "updatedAt">,
) {
  const tickets = await readLocalSupportTickets();
  const now = new Date().toISOString();
  const ticket: DevelopmentTicketRecord = {
    id: crypto.randomUUID(),
    status: "PENDING",
    createdAt: now,
    updatedAt: now,
    ...input,
  };

  tickets.unshift(ticket);
  await writeLocalSupportTickets(tickets);
  return ticket;
}

export async function getLocalSupportTickets() {
  return readLocalSupportTickets();
}

export async function resolveLocalSupportTicket(ticketId: string) {
  const tickets = await readLocalSupportTickets();
  const nextTickets = tickets.map((ticket) =>
    ticket.id === ticketId
      ? { ...ticket, status: "RESOLVED" as const, updatedAt: new Date().toISOString() }
      : ticket,
  );

  await writeLocalSupportTickets(nextTickets);
}
