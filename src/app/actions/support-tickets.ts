"use server";

import type {
  SupportTicket,
  SupportTicketCreateInput,
  SupportTicketListFilter,
  SupportTicketListResult,
  SupportTicketUpdateInput,
} from "@/types/data";
import { getMockSupportTicketById, getMockSupportTickets } from "@/lib/mock-support-tickets";

/**
 * MVP: in-memory mock. Replace with Prisma / DB calls.
 * Server Actions boundary for list + CRUD-shaped operations.
 */

function applyFilter(items: SupportTicket[], f: SupportTicketListFilter): SupportTicket[] {
  return items.filter((t) => {
    if (f.system && t.system !== f.system) return false;
    if (f.requestCategory && t.requestCategory !== f.requestCategory) return false;
    if (f.requestChannel && t.requestChannel !== f.requestChannel) return false;
    if (f.assigneeName && t.assigneeName !== f.assigneeName) return false;
    if (f.fromDate && t.requestedDate < f.fromDate) return false;
    if (f.toDate && t.requestedDate > f.toDate) return false;
    if (f.q) {
      const q = f.q.toLowerCase();
      const hay = [
        t.description,
        t.requesterName,
        t.assigneeName,
        t.system,
        t.department ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export async function listSupportTickets(
  filter: SupportTicketListFilter = {},
): Promise<SupportTicketListResult> {
  const all = getMockSupportTickets();
  const items = applyFilter(all, filter);
  return { items, total: items.length };
}

export async function getSupportTicket(id: string): Promise<SupportTicket | null> {
  return getMockSupportTicketById(id) ?? null;
}

export async function createSupportTicket(
  input: SupportTicketCreateInput,
): Promise<{ ok: boolean; id?: string; error?: string }> {
  void input;
  return { ok: false, error: "MVP: 생성은 DB 연동 후 구현" };
}

export async function updateSupportTicket(
  id: string,
  patch: SupportTicketUpdateInput,
): Promise<{ ok: boolean; error?: string }> {
  void id;
  void patch;
  return { ok: false, error: "MVP: 수정은 DB 연동 후 구현" };
}

export async function deleteSupportTicket(id: string): Promise<{ ok: boolean; error?: string }> {
  void id;
  return { ok: false, error: "MVP: 삭제는 DB 연동 후 구현" };
}
