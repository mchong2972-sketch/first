import { SupportTicketTable } from "@/components/SupportTicketTable";
import { VocAnalyticsDashboard } from "@/components/VocAnalyticsDashboard";
import { buildVocAnalytics } from "@/lib/support-ticket-analytics";
import { getMockSupportTickets } from "@/lib/mock-support-tickets";

export default function HomePage() {
  const tickets = getMockSupportTickets();
  const analytics = buildVocAnalytics(tickets);

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">IT 요청 분석</h1>
        <p className="mt-1 max-w-3xl text-sm text-spotify-muted">
          시스템·구분·채널·담당자 기준으로 집계하고, 일별 추이와 도표로 요약합니다. 우측 하단 **분석 챗봇**에
          같은 데이터 기준으로 질문할 수 있습니다. 아래 표에서 개별 건을 확인할 수 있습니다.
        </p>
      </div>

      <VocAnalyticsDashboard analytics={analytics} />

      <section className="space-y-3 border-t border-spotify-border pt-10">
        <div>
          <h2 className="text-lg font-bold text-white">원본 요청 목록</h2>
          <p className="mt-1 text-sm text-spotify-muted">시스템 열을 클릭하면 상세 화면으로 이동합니다.</p>
        </div>
        <SupportTicketTable tickets={tickets} />
      </section>
    </div>
  );
}
