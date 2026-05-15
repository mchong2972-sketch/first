import type { IsoDateString, SupportTicket } from "@/types/data";

export type BreakdownRow = {
  label: string;
  count: number;
  effortHours: number;
  sharePercent: number;
};

export type DailyTrendRow = {
  date: IsoDateString;
  count: number;
  effortHours: number;
};

export type VocAnalyticsSummary = {
  ticketCount: number;
  totalEffortHours: number;
  avgEffortPerTicket: number;
  dateFrom: IsoDateString | null;
  dateTo: IsoDateString | null;
  uniqueSystems: number;
  uniqueAssignees: number;
  uniqueRequesters: number;
  uniqueChannels: number;
  uniqueCategories: number;
};

export type VocAnalytics = {
  summary: VocAnalyticsSummary;
  bySystem: BreakdownRow[];
  byCategory: BreakdownRow[];
  byChannel: BreakdownRow[];
  byAssignee: BreakdownRow[];
  byRequester: BreakdownRow[];
  byDepartment: BreakdownRow[];
  dailyTrend: DailyTrendRow[];
};

function compareIsoDate(a: IsoDateString, b: IsoDateString): number {
  return a.localeCompare(b);
}

function aggregateField(
  tickets: SupportTicket[],
  pick: (t: SupportTicket) => string,
): BreakdownRow[] {
  const total = tickets.length;
  if (total === 0) return [];

  const map = new Map<string, { count: number; effort: number }>();
  for (const t of tickets) {
    const key = pick(t) || "(미입력)";
    const cur = map.get(key) ?? { count: 0, effort: 0 };
    cur.count += 1;
    cur.effort += t.effortHours;
    map.set(key, cur);
  }

  return [...map.entries()]
    .map(([label, v]) => ({
      label,
      count: v.count,
      effortHours: Math.round(v.effort * 100) / 100,
      sharePercent: Math.round((v.count / total) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count);
}

function dailyTrend(tickets: SupportTicket[]): DailyTrendRow[] {
  const map = new Map<IsoDateString, { count: number; effort: number }>();
  for (const t of tickets) {
    const d = t.requestedDate;
    const cur = map.get(d) ?? { count: 0, effort: 0 };
    cur.count += 1;
    cur.effort += t.effortHours;
    map.set(d, cur);
  }
  return [...map.entries()]
    .sort(([a], [b]) => compareIsoDate(a, b))
    .map(([date, v]) => ({
      date,
      count: v.count,
      effortHours: Math.round(v.effort * 100) / 100,
    }));
}

export function buildVocAnalytics(tickets: SupportTicket[]): VocAnalytics {
  const n = tickets.length;
  const dates = tickets.map((t) => t.requestedDate).sort(compareIsoDate);
  const dateFrom = dates[0] ?? null;
  const dateTo = dates[dates.length - 1] ?? null;

  const totalEffort = tickets.reduce((s, t) => s + t.effortHours, 0);
  const systems = new Set(tickets.map((t) => t.system));
  const assignees = new Set(tickets.map((t) => t.assigneeName));
  const requesters = new Set(tickets.map((t) => t.requesterName));
  const channels = new Set(tickets.map((t) => t.requestChannel));
  const categories = new Set(tickets.map((t) => t.requestCategory));

  const summary: VocAnalyticsSummary = {
    ticketCount: n,
    totalEffortHours: Math.round(totalEffort * 100) / 100,
    avgEffortPerTicket: n ? Math.round((totalEffort / n) * 1000) / 1000 : 0,
    dateFrom,
    dateTo,
    uniqueSystems: systems.size,
    uniqueAssignees: assignees.size,
    uniqueRequesters: requesters.size,
    uniqueChannels: channels.size,
    uniqueCategories: categories.size,
  };

  return {
    summary,
    bySystem: aggregateField(tickets, (t) => t.system),
    byCategory: aggregateField(tickets, (t) => t.requestCategory),
    byChannel: aggregateField(tickets, (t) => t.requestChannel),
    byAssignee: aggregateField(tickets, (t) => t.assigneeName),
    byRequester: aggregateField(tickets, (t) => t.requesterName),
    byDepartment: aggregateField(tickets, (t) => (t.department && t.department.trim() ? t.department : "(부서 미기재)")),
    dailyTrend: dailyTrend(tickets),
  };
}
