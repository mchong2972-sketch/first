import type { SupportTicket } from "@/types/data";

type Props = { ticket: SupportTicket };

export function SupportTicketDetail({ ticket }: Props) {
  return (
    <article className="rounded-lg bg-spotify-surface p-6 shadow-spotify-card ring-1 ring-spotify-border">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-spotify-muted">티켓 ID</p>
          <p className="mt-1 font-mono text-sm text-white">{ticket.id}</p>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-wide text-spotify-muted">요청일</p>
          <p className="mt-1 text-lg font-bold text-white">{ticket.requestedDate}</p>
        </div>
      </div>

      <dl className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">시스템</dt>
          <dd className="mt-1 text-base font-semibold text-white">{ticket.system}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">요청 구분</dt>
          <dd className="mt-1 text-base text-white">{ticket.requestCategory}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">요청 채널</dt>
          <dd className="mt-1 text-base text-white">{ticket.requestChannel}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">처리 공수</dt>
          <dd className="mt-1 text-base tabular-nums text-white">{ticket.effortHours}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">요청 부서</dt>
          <dd className="mt-1 text-base text-white">{ticket.department ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-spotify-muted">요청자 / 처리자</dt>
          <dd className="mt-1 text-base text-white">
            {ticket.requesterName}
            <span className="text-spotify-subtle"> · </span>
            {ticket.assigneeName}
          </dd>
        </div>
      </dl>

      <section className="mt-8">
        <h2 className="text-xs font-bold uppercase text-spotify-muted">요청 내용</h2>
        <p className="mt-2 whitespace-pre-wrap rounded-lg bg-spotify-raised p-4 text-sm leading-relaxed text-spotify-muted ring-1 ring-spotify-border">
          {ticket.description}
        </p>
      </section>

      <footer className="mt-8 flex flex-wrap gap-4 border-t border-spotify-border pt-6 text-xs text-spotify-subtle">
        <span>createdAt: {ticket.createdAt}</span>
        <span>updatedAt: {ticket.updatedAt}</span>
      </footer>
    </article>
  );
}
