import type { Ticket } from "./types";

/** Abstraction over GitHub Issues/Projects (#9) or an in-memory store (empty by default). */
export interface TicketsDataSource {
  listTickets(): Promise<Ticket[]>;
  updateTicket(ticket: Ticket): Promise<Ticket>;
  createTicket?(ticket: Ticket): Promise<Ticket>;
}

/** In-memory store for local drag-and-drop until GitHub sync lands (#9). */
export class InMemoryTicketsDataSource implements TicketsDataSource {
  private tickets: Ticket[];

  constructor(seed: Ticket[] = []) {
    this.tickets = seed.map((t) => ({ ...t }));
  }

  async listTickets(): Promise<Ticket[]> {
    return this.tickets.map((t) => ({ ...t }));
  }

  async updateTicket(ticket: Ticket): Promise<Ticket> {
    const idx = this.tickets.findIndex((t) => t.Id === ticket.Id);
    if (idx >= 0) {
      this.tickets[idx] = { ...ticket };
    }
    return { ...ticket };
  }

  async createTicket(ticket: Ticket): Promise<Ticket> {
    this.tickets.push({ ...ticket });
    return { ...ticket };
  }
}

/** Production portal starts with no tickets until #9 wires GitHub Issues + Project. */
export function createDefaultTicketsDataSource(): TicketsDataSource {
  return new InMemoryTicketsDataSource();
}