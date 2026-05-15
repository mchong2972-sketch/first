import type { SupportTicket } from "@/types/data";
import type { VocAnalytics } from "@/lib/support-ticket-analytics";

/** LLM·규칙 엔진이 참고할 수 있게 집계·원본을 압축한 텍스트 */
export function buildVocChatDataContext(analytics: VocAnalytics, tickets: SupportTicket[]): string {
  const summary = analytics.summary;
  const lines: string[] = [
    "## 데이터 정의",
    "IT VOC(고객의 소리) 처리 현황 스냅샷입니다. 필드는 요청일·시스템·요청구분·요청채널·요청내용·요청부서·요청자·처리공수·처리자이며, `sample_data.csv`와 동일한 의미 구조를 갖습니다.",
    "인사 관련 부서 질의 시 조직 표준 명칭 **CULTURE&PEOPLE팀**을 우선 지칭하되, 스냅샷의 `요청부서` 라벨과 문자열이 일치하지 않을 수 있습니다.",
    "",
    "## 집계 요약",
    `- 총 요청 건수: ${summary.ticketCount}건`,
    `- 처리 공수 합계: ${summary.totalEffortHours} (건당 평균 ${summary.avgEffortPerTicket})`,
    `- 기간: ${summary.dateFrom ?? "?"} ~ ${summary.dateTo ?? "?"}`,
    `- 고유 시스템: ${summary.uniqueSystems}개, 처리자: ${summary.uniqueAssignees}명, 요청자: ${summary.uniqueRequesters}명`,
    `- 고유 채널: ${summary.uniqueChannels}종, 요청 구분 유형: ${summary.uniqueCategories}종`,
    "",
    "## 시스템별 (건수 / 공수합 / 비중%)",
    ...analytics.bySystem.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 요청 구분별",
    ...analytics.byCategory.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 채널별",
    ...analytics.byChannel.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 처리자별",
    ...analytics.byAssignee.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 요청자별",
    ...analytics.byRequester.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 요청 부서별",
    ...analytics.byDepartment.map((r) => `- ${r.label}: ${r.count}건, 공수 ${r.effortHours}, ${r.sharePercent}%`),
    "",
    "## 일별 추이 (요청일, 건수, 공수)",
    ...analytics.dailyTrend.map((d) => `- ${d.date}: ${d.count}건, 공수 ${d.effortHours}`),
    "",
    "## 개별 요청 (요약)",
  ];

  const maxTickets = 120;
  const slice = tickets.slice(0, maxTickets);
  for (const t of slice) {
    const desc = t.description.length > 120 ? `${t.description.slice(0, 120)}…` : t.description;
    lines.push(
      `- [${t.requestedDate}] ${t.system} / ${t.requestCategory} / ${t.requestChannel} | ${t.requesterName} → ${t.assigneeName} | 공수 ${t.effortHours} | ${desc}`,
    );
  }
  if (tickets.length > maxTickets) {
    lines.push(`(총 ${tickets.length}건 중 상위 ${maxTickets}건만 나열)`);
  }

  return lines.join("\n");
}
