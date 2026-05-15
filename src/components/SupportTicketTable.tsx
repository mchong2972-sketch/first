"use client";

import Link from "next/link";
import type { SupportTicket } from "@/types/data";

type Props = { tickets: SupportTicket[] };

export function SupportTicketTable({ tickets }: Props) {
  return (
    <div className="overflow-hidden rounded-lg bg-spotify-surface shadow-spotify-card ring-1 ring-spotify-border">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-spotify-border text-left text-sm">
          <thead className="bg-spotify-raised text-xs font-bold uppercase tracking-wide text-spotify-muted">
            <tr>
              <th className="px-4 py-3">요청일</th>
              <th className="px-4 py-3">시스템</th>
              <th className="px-4 py-3">구분</th>
              <th className="px-4 py-3">채널</th>
              <th className="px-4 py-3">요청자</th>
              <th className="px-4 py-3">처리자</th>
              <th className="px-4 py-3 text-right">공수</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-spotify-border">
            {tickets.map((t) => (
              <tr key={t.id} className="transition-colors hover:bg-spotify-raised/80">
                <td className="whitespace-nowrap px-4 py-3 text-spotify-muted">{t.requestedDate}</td>
                <td className="px-4 py-3">
                  <Link
                    href={`/requests/${t.id}`}
                    className="font-bold text-spotify-green transition hover:text-spotify-green-hover hover:underline"
                  >
                    {t.system}
                  </Link>
                </td>
                <td className="px-4 py-3 text-white">{t.requestCategory}</td>
                <td className="px-4 py-3 text-spotify-muted">{t.requestChannel}</td>
                <td className="px-4 py-3 text-white">{t.requesterName}</td>
                <td className="px-4 py-3 text-spotify-muted">{t.assigneeName}</td>
                <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-spotify-muted">
                  {t.effortHours}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-spotify-border px-4 py-2 text-xs text-spotify-subtle">
        총 {tickets.length}건
      </p>
    </div>
  );
}
