import { SAMPLE_TICKETS } from "./sampleTickets";
import type { Ticket } from "./types";

/** Abstraction over GitHub Issues/Projects (future) or sample data (now). */
export interface TicketsDataSource {
  listTickets(): Promise<Ticket[]>;
  updateTicket(ticket: Ticket): Promise<Ticket>;
  createTicket?(ticket: Ticket): Promise<Ticket>;
}

export class SampleTicketsDataSource implements TicketsDataSource {
  private tickets: Ticket[];

  constructor(seed: Ticket[] = SAMPLE_TICKETS) {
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

/** Default data source for M1 shell — swap for GitHubTicketsDataSource later. */
export function createDefaultTicketsDataSource(): TicketsDataSource {
  return new SampleTicketsDataSource();
}