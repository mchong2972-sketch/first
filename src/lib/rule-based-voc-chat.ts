import type { SupportTicket } from "@/types/data";
import type { BreakdownRow, VocAnalytics } from "@/lib/support-ticket-analytics";

/** 질문에 명시된 지표만 답에 포함 (미언급 항목은 생략) */
export type MetricFlags = { count: boolean; effort: boolean; share: boolean };

export function inferMetrics(q: string): MetricFlags {
  const n = q.replace(/\s/g, "").toLowerCase();

  if (/건수만|개수만/.test(n)) return { count: true, effort: false, share: false };
  if (/공수만|공수합만/.test(n)) return { count: false, effort: true, share: false };
  if (/비중만|비율만|퍼센트만/.test(n)) return { count: false, effort: false, share: true };

  if (
    /시스템별|구분별|채널별|처리자별|요청자별|부서별/.test(q) &&
    /공수/.test(q) &&
    !/%|비중|비율|퍼센트|percent|ratio/.test(q)
  ) {
    return { count: true, effort: true, share: false };
  }

  const hasShare = /비중|비율|퍼센트|%|percent|ratio/.test(q);
  const hasEffort = /공수|처리공수|effort|hours/i.test(q);
  const hasCount =
    /건수|개수|how\s*many|howmany/i.test(q) ||
    /몇\s*건|몇\s*개|몇건|몇개/.test(n) ||
    (/\b몇\b/.test(q) && /건|개/.test(q));

  if (hasCount && !hasEffort && !hasShare) return { count: true, effort: false, share: false };
  if (hasEffort && !hasCount && !hasShare) return { count: false, effort: true, share: false };
  if (hasShare && !hasCount && !hasEffort) return { count: false, effort: false, share: true };

  if (hasCount && hasEffort && !hasShare) return { count: true, effort: true, share: false };
  if (hasCount && hasShare && !hasEffort) return { count: true, effort: false, share: true };
  if (hasEffort && hasShare && !hasCount) return { count: false, effort: true, share: true };
  if (hasCount && hasEffort && hasShare) return { count: true, effort: true, share: true };

  if (/일별|추이|트렌드|daily|trend/i.test(q) && !hasCount && !hasEffort && !hasShare) {
    return { count: true, effort: true, share: false };
  }

  return { count: true, effort: false, share: false };
}

function describeRowMetrics(r: BreakdownRow, m: MetricFlags): string {
  const parts: string[] = [];
  if (m.count) parts.push(`**${r.count}건**`);
  if (m.effort) parts.push(`공수 합 **${r.effortHours}**`);
  if (m.share) parts.push(`비중 **${r.sharePercent}%**`);
  if (parts.length === 0) parts.push(`**${r.count}건**`);
  return parts.join(", ");
}

function answerEntityLine(prefix: string, label: string, row: BreakdownRow, m: MetricFlags): string {
  return `${prefix} **${label}**은(는) ${describeRowMetrics(row, m)}입니다.`;
}

function formatBreakdown(title: string, rows: BreakdownRow[], maxRows: number, m: MetricFlags): string {
  if (rows.length === 0) return `${title} 데이터가 없습니다.`;
  const body = rows
    .slice(0, maxRows)
    .map((r) => `· ${r.label}: ${describeRowMetrics(r, m)}`)
    .join("\n");
  const more = rows.length > maxRows ? `\n… 외 ${rows.length - maxRows}개 항목은 화면 집계 표를 참고하세요.` : "";
  return `${title}\n${body}${more}`;
}

function busiestDay(analytics: VocAnalytics, m: MetricFlags): string {
  const { dailyTrend } = analytics;
  if (dailyTrend.length === 0) return "일별 데이터가 없습니다.";
  let max = dailyTrend[0]!;
  for (const d of dailyTrend) {
    if (d.count > max.count) max = d;
  }
  const parts: string[] = [`**${max.date}**`];
  if (m.count) parts.push(`**${max.count}건**`);
  if (m.effort) parts.push(`공수 ${max.effortHours}`);
  return `요청이 가장 많았던 날은 ${parts.join(", ")}입니다.`;
}

function quietestDay(analytics: VocAnalytics, m: MetricFlags): string {
  const { dailyTrend } = analytics;
  if (dailyTrend.length === 0) return "일별 데이터가 없습니다.";
  let min = dailyTrend[0]!;
  for (const d of dailyTrend) {
    if (d.count < min.count) min = d;
  }
  const parts: string[] = [`**${min.date}**`];
  if (m.count) parts.push(`**${min.count}건**`);
  if (m.effort) parts.push(`공수 ${min.effortHours}`);
  return `요청이 가장 적었던 날은 ${parts.join(", ")}입니다.`;
}

function medianEffort(tickets: SupportTicket[]): number {
  if (tickets.length === 0) return 0;
  const arr = tickets.map((t) => t.effortHours).sort((a, b) => a - b);
  const mid = Math.floor(arr.length / 2);
  if (arr.length % 2 === 1) return arr[mid]!;
  return Math.round(((arr[mid - 1]! + arr[mid]!) / 2) * 1000) / 1000;
}

function maxEffortTicket(tickets: SupportTicket[]): SupportTicket | null {
  if (!tickets.length) return null;
  return tickets.reduce((a, b) => (a.effortHours >= b.effortHours ? a : b));
}

function minEffortTicket(tickets: SupportTicket[]): SupportTicket | null {
  if (!tickets.length) return null;
  return tickets.reduce((a, b) => (a.effortHours <= b.effortHours ? a : b));
}

function extractTopN(q: string, fallback: number): number {
  const m = q.match(/(?:상위|top)\s*(\d{1,2})/i);
  if (m?.[1]) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 20) return n;
  }
  return fallback;
}

function haystack(t: SupportTicket): string {
  return [
    t.description,
    t.system,
    t.requestCategory,
    t.requestChannel,
    t.requesterName,
    t.assigneeName,
    t.department ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

const STOP_TOKENS = new Set([
  "알려줘",
  "알려",
  "말해줘",
  "해줘",
  "해주세요",
  "좀",
  "뭐야",
  "뭔가",
  "있나",
  "있어",
  "건수",
  "건",
  "개",
  "데이터",
  "질문",
  "관련",
  "대한",
  "대해",
  "으로",
  "에서",
  "이랑",
  "그리고",
]);

function significantTokens(q: string): string[] {
  const cleaned = q.replace(/[?!？.,，、'"“”]/g, " ");
  const parts = cleaned
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && !STOP_TOKENS.has(s));
  const out: string[] = [];
  for (const p of parts) {
    if (/^[\d-]+$/.test(p)) continue;
    out.push(p);
  }
  return [...new Set(out)].sort((a, b) => b.length - a.length);
}

function tryKeywordTicketSearch(question: string, tickets: SupportTicket[], m: MetricFlags): string | null {
  const tokens = significantTokens(question);
  const fmtHit = (t: SupportTicket) => {
    if (m.count && !m.effort && !m.share) {
      return `· ${t.requestedDate} | ${t.system} | ${t.requestCategory}`;
    }
    const bits = [`· ${t.requestedDate}`, t.system, t.requestCategory, `${t.requesterName} → ${t.assigneeName}`];
    if (m.effort) bits.push(`공수 ${t.effortHours}`);
    const short = t.description.length > 72 ? `${t.description.slice(0, 72)}…` : t.description;
    return `${bits.join(" | ")}\n  ${short}`;
  };

  const tryMatch = (needle: string) => {
    const low = needle.toLowerCase();
    if (low.length < 2) return null;
    const hits = tickets.filter((t) => haystack(t).includes(low));
    if (hits.length === 0) return null;
    const intro =
      m.count && !m.effort && !m.share
        ? `검색어 「${needle}」에 해당하는 요청은 **${hits.length}건**입니다.`
        : `검색어 「${needle}」과(와) 맞는 요청은 **${hits.length}건**입니다.`;
    const tail =
      hits.length > 10
        ? `\n… 총 ${hits.length}건 중 10건만 표시했습니다.`
        : "";
    return `${intro}\n\n${hits.slice(0, 10).map(fmtHit).join("\n\n")}${tail}`;
  };

  for (const tok of tokens) {
    const r = tryMatch(tok);
    if (r) return r;
  }
  const collapsed = question.replace(/\s/g, "");
  if (collapsed.length >= 2 && collapsed.length <= 40) {
    return tryMatch(question.trim());
  }
  return null;
}

function findRowsByLabelInQuestion(q: string, rows: BreakdownRow[]): BreakdownRow[] {
  const sorted = [...rows].sort((a, b) => b.label.length - a.label.length);
  const hit: BreakdownRow[] = [];
  for (const r of sorted) {
    if (r.label.length === 0) continue;
    if (q.includes(r.label)) hit.push(r);
  }
  return hit;
}

function tryCompareSystems(q: string, analytics: VocAnalytics, m: MetricFlags): string | null {
  if (!/비교|vs|대비|차이|과|와/.test(q) && !/vs/i.test(q)) return null;
  const hits = findRowsByLabelInQuestion(q, analytics.bySystem);
  if (hits.length < 2) return null;
  const [a, b] = hits;
  const title = m.count && !m.effort && !m.share ? "**건수** 비교" : "비교";
  const lines = [
    `**${a.label}** vs **${b.label}** (${title})`,
    `· ${a.label}: ${describeRowMetrics(a, m)}`,
    `· ${b.label}: ${describeRowMetrics(b, m)}`,
  ];
  if (m.count) {
    lines.push(
      a.count === b.count
        ? "→ 건수는 동일합니다."
        : a.count > b.count
          ? `→ **${a.label}**이(가) ${a.count - b.count}건 더 많습니다.`
          : `→ **${b.label}**이(가) ${b.count - a.count}건 더 많습니다.`,
    );
  }
  return lines.join("\n");
}

function tryPercentForLabel(q: string, rows: BreakdownRow[], kind: string): string | null {
  if (!/%|퍼센트|비율|percent|ratio/i.test(q)) return null;
  const hits = findRowsByLabelInQuestion(q, rows);
  const row = hits[0];
  if (!row) return null;
  const m = inferMetrics(q);
  const parts: string[] = [];
  if (m.share) parts.push(`**${row.sharePercent}%**`);
  if (m.count) parts.push(`건수 **${row.count}건**`);
  if (m.effort) parts.push(`공수 합 **${row.effortHours}**`);
  if (parts.length === 0) parts.push(`**${row.sharePercent}%**`);
  return `${kind} **${row.label}**은(는) ${parts.join(", ")}입니다.`;
}

/** 사람(처리자·요청자) 축에서 건수 최소를 묻는 표현 */
function leastCountPersonHint(n: string, q: string): boolean {
  return (
    /가장적은|가장적게|가장\s*적은|제일\s*적은|건수가\s*가장\s*적|건수.*가장적/.test(n) ||
    /적은\s*(사람|분|누구)/.test(n) ||
    (/적은|적게|하위|최소|least|bottom/i.test(n) && (/(사람|분|누구)/.test(q) || /건수/.test(q))) ||
    (/처리자|담당|처리자별/.test(q) && /(한가|여유|덜\s*바쁜|바쁘지\s*않|일\s*적게)/.test(n))
  );
}

/** 빠른 처리·누구에게 문의 등 → 처리 건수 최소 담당자 휴리스틱 (데이터에 SLA 없음을 전제) */
function wantsLeastBusyAssigneeForRouting(n: string, q: string): boolean {
  if (isRequesterCentricWhoQuestion(q)) return false;
  const askWho =
    /누구(?:한테|에게|께)|어디(?:에|서)?\s*물어보|누구\s*에게\s*부탁|담당.*?누구|누구.*?담당|문의.*?누구|연락.*?누구|찾아가면|내면\s*좋|의뢰하면|맡기면|물어보면|물어볼|물어야|물어봐야|여쭤보면/.test(q) ||
    /누구한테|누구에게|물어보면|물어볼/.test(n) ||
    /(?:문의|연락|전화|메일).{0,32}(?:누구|누가|담당|어느\s*분|어느\s*담당)|(?:누구|누가|담당).{0,32}(?:문의|연락|전화|메일)/.test(q);
  const urgency =
    /빨리|빠르게|빠른|신속|하루빨리|가장\s*빨리|제일\s*빨리|급하게|조금이라도\s*빨리|asap|soon|quick|fast|earliest/i.test(q) ||
    /빨리|빠르|빨른/.test(n);
  const processing =
    /처리|승인|결재|요청|접수|회신|반려|상신|방문|출입|처리받|받을\s*수|받고\s*싶|진행|도와|부탁|맡기|승인처리/.test(q);
  const recommendFast =
    /추천|골라줘|어느\s*분|어느\s*담당|가장\s*나은|나을까|좋을까|유리|유리할/.test(q) &&
    (urgency || /빨리|빠르|신속|급|처리|승인/.test(q));
  if (recommendFast && /처리|승인|담당|문의|연락|접수/.test(q) && (askWho || /누구/.test(q))) return true;
  if (askWho && urgency && processing) return true;
  if (askWho && processing && /업무|담당|받을|받고|되게|되나|될까|할까|처리받/.test(q)) return true;
  if (urgency && processing && /누구|누가/.test(q) && !/요청자\s*가|신청자\s*가/.test(q)) return true;
  return false;
}

/** “요청자 관점으로 누구에게”만 있을 때는 처리자 라우팅 휴리스틱 제외 */
function isRequesterCentricWhoQuestion(q: string): boolean {
  return (
    (/요청자|신청자/.test(q) || /^내가\s*요청/.test(q.trim())) &&
    !/처리자|담당자|담당|처리받|승인.*받|접수.*받/.test(q)
  );
}

/** 처리자(담당) 축에서 공수 합이 가장 적은 사람 */
function wantsLeastEffortAssignee(n: string, q: string): boolean {
  if (!/처리자|담당|담당자|처리자별/.test(q)) return false;
  if (!/공수|effort|hours/i.test(q)) return false;
  return (
    /공수.*(?:가장\s*적|가장적은|최소|하위|적게|least|bottom)|(?:가장\s*적|최소|하위|적게).{0,12}(?:공수)|공수\s*합.*적|적은\s*공수|공수가\s*적/.test(
      n,
    ) || /공수.*적은|적은.*공수|공수.*최소|최소.*공수/.test(q)
  );
}

function answerLeastByEffortSum(
  rows: BreakdownRow[],
  m: MetricFlags,
  emptyMsg: string,
): string {
  if (!rows.length) return emptyMsg;
  const minE = Math.min(...rows.map((r) => r.effortHours));
  const least = rows.filter((r) => r.effortHours === minE);
  const names = least.map((p) => `**${p.label}**`).join(", ");
  if (least.length === 1) {
    const p = least[0]!;
    return `처리 공수 합이 가장 적은 처리자는 ${names}입니다. (${describeRowMetrics(p, m)})`;
  }
  const metricsMatch = least.every(
    (r) => r.count === least[0]!.count && r.sharePercent === least[0]!.sharePercent,
  );
  if (metricsMatch) {
    return `처리 공수 합이 가장 적은 처리자는 ${names}입니다. (동일 ${describeRowMetrics(least[0]!, m)})`;
  }
  const lines = least.map((p) => `· **${p.label}**: ${describeRowMetrics(p, m)}`).join("\n");
  return `처리 공수 합이 가장 적은 처리자는 ${names}입니다.\n${lines}`;
}

function answerLeastAssigneeRoutingHeuristic(rows: BreakdownRow[], m: MetricFlags, emptyMsg: string): string {
  const factual = answerLeastByCount("처리자", "처리", rows, m, emptyMsg);
  if (factual === emptyMsg) return factual;
  return (
    "실제 **처리 속도·SLA**는 이 데이터에 없어 보장할 수 없습니다. 다만 같은 기간에 **처리 건수가 적을수록** 담당 업무가 상대적으로 가벼울 **가능성**이 있어, 그 기준으로는 아래와 같습니다.\n\n" +
    factual
  );
}

/** VOC 건수만으로 ‘덜 쓰임’을 짐작할 때 쓰는 고지 (실제 이용량·중요도와 다를 수 있음) */
const VOC_USAGE_PROXY_NOTE =
  "실제 **서비스 이용량·업무 중요도·보안·규제**는 이 표에 없습니다. 아래는 **같은 기간 IT 요청(VOC) 건수가 가장 적음**을 ‘상대적으로 VOC가 덜 걸린 항목’으로 보는 **단순 휴리스틱**입니다. 제거·통합 여부는 반드시 다른 근거와 함께 판단하세요.";

function removalOrDeprioritizeIntent(n: string, q: string): boolean {
  const t = `${q}\n${n}`;
  return (
    /없애|없앨|없애도|없앤다|제거|폐지|중단|말소|삭제|빼|줄이|축소|통합|정리|솎|미사용|안\s*쓰|안쓰|잘\s*안|저활용|저조|비중\s*낮|우선순위\s*낮|라인업|포트폴리오|라인\s*정리|닫아도|닫을|중단해도|sunset|retire|drop|cut/i.test(
      t,
    ) ||
    (/될까|될지|해도\s*되|괜찮|어떨까|어느|어떤|무엇|무슨|뭘|뭔가|언제\s*없애/.test(t) &&
      /없애|제거|폐지|줄이|빼|통합|미사용|닫/.test(t))
  );
}

/** 티켓 문의(오류 수정 등)와 제품·채널 포트폴리오 정리 질문 구분 */
function isSupportTicketBugfixWording(q: string, n: string): boolean {
  return /오류|에러|버그|장애|고장|안돼|안됨|작동\s*안|수정|해결|조치|로그|스택|재현|패치|hotfix/i.test(
    q + n,
  );
}

function wantsSystemRemovalUsageHeuristic(n: string, q: string): boolean {
  const c = q + n;
  if (!/시스템/.test(c)) return false;
  if (!removalOrDeprioritizeIntent(n, q)) return false;
  const strong =
    /시스템\s*중|시스템중|시스템\s*들|여러\s*시스템|시스템\s*간|무언갈|무엇을|뭘\s*없애|무엇을\s*없애|포트폴리오|라인\s*정리|비용\s*줄이|비용절감|서비스\s*정리|통합\s*검토|정리\s*하고\s*싶/.test(
      c,
    );
  const mild =
    /시스템을\s*없애|시스템을\s*제거|시스템을\s*폐지|시스템(?:과|와)?\s*통합|시스템\s*통합|시스템\s*축소|시스템\s*정리/.test(c) ||
    (/시스템/.test(c) && /통합|축소|폐지|라인|포트폴리오|서비스\s*정리|정리\s*하고\s*싶|비용\s*줄이|비용절감/.test(c));
  const portfolio = strong || mild;
  if (isSupportTicketBugfixWording(q, n) && !strong) return false;
  return portfolio;
}

function wantsChannelRemovalUsageHeuristic(n: string, q: string): boolean {
  const c = q + n;
  if (!removalOrDeprioritizeIntent(n, q)) return false;
  if (!/채널|접수채널/.test(c)) return false;
  if (isSupportTicketBugfixWording(q, n)) return false;
  return /채널\s*중|채널중|여러\s*채널|채널.*(하나|중|무엇|뭘)|어떤\s*채널|접수.*중|무슨\s*채널|채널을\s*없애|채널.*없애|채널.*제거|채널.*통합/.test(c);
}

function wantsCategoryRemovalUsageHeuristic(n: string, q: string): boolean {
  const c = q + n;
  if (!removalOrDeprioritizeIntent(n, q)) return false;
  if (!/요청\s*구분|구분\s*중|구분중|유형|카테고리|구분\s*들|여러\s*구분|유형\s*중/.test(c)) return false;
  if (isSupportTicketBugfixWording(q, n) && !/통합|폐지|라인|정리|축소|포트폴리오|서비스\s*정리|운영\s*정리/.test(c))
    return false;
  return /구분\s*중|구분중|유형\s*중|여러\s*구분|무엇|뭘|어떤\s*유형|어떤\s*구분|구분을\s*없애|구분.*없애|유형.*통합|요청\s*구분|카테고리\s*(?:중|통합|없애|제거)|구분.*(?:통합|없애|제거|폐지)/.test(
    c,
  );
}

function answerLeastCountVocUsageProxy(
  rows: BreakdownRow[],
  entityLabel: string,
  m: MetricFlags,
  emptyMsg: string,
): string {
  if (!rows.length) return emptyMsg;
  const minC = Math.min(...rows.map((r) => r.count));
  const least = rows.filter((r) => r.count === minC);
  const names = least.map((p) => `**${p.label}**`).join(", ");
  let body: string;
  if (least.length === 1) {
    const p = least[0]!;
    body = `그 기준으로는 **요청 건수가 가장 적은** ${entityLabel}는 ${names}입니다. (${describeRowMetrics(p, m)})`;
  } else {
    const metricsMatch = least.every(
      (r) => r.effortHours === least[0]!.effortHours && r.sharePercent === least[0]!.sharePercent,
    );
    body = metricsMatch
      ? `요청 건수가 가장 적은 ${entityLabel}(동일 최소)는 ${names}입니다. (동일 ${describeRowMetrics(least[0]!, m)})`
      : `요청 건수가 가장 적은 ${entityLabel}는 ${names}입니다.\n${least.map((p) => `· **${p.label}**: ${describeRowMetrics(p, m)}`).join("\n")}`;
  }
  return `${VOC_USAGE_PROXY_NOTE}\n\n${body}`;
}

function answerLeastByCount(
  roleNoun: string,
  verbPhrase: string,
  rows: BreakdownRow[],
  m: MetricFlags,
  emptyMsg: string,
): string {
  if (!rows.length) return emptyMsg;
  const minCount = Math.min(...rows.map((r) => r.count));
  const least = rows.filter((r) => r.count === minCount);
  const names = least.map((p) => `**${p.label}**`).join(", ");

  if (least.length === 1) {
    const p = least[0]!;
    return `${verbPhrase} 건수가 가장 적은 ${roleNoun}는 ${names}입니다. (${describeRowMetrics(p, m)})`;
  }

  const metricsMatch = least.every(
    (r) => r.effortHours === least[0]!.effortHours && r.sharePercent === least[0]!.sharePercent,
  );
  if (metricsMatch) {
    return `${verbPhrase} 건수가 가장 적은 ${roleNoun}는 ${names}입니다. (동일 ${describeRowMetrics(least[0]!, m)})`;
  }

  const lines = least.map((p) => `· **${p.label}**: ${describeRowMetrics(p, m)}`).join("\n");
  return `${verbPhrase} 건수가 가장 적은 ${roleNoun}는 ${names}입니다.\n${lines}`;
}

/** 데이터 밖 실행(권한 부여 등) 요청 시 안내 */
function tryExecutionOutsideDataScope(q: string, n: string): string | null {
  const t = `${q}\n${n}`;
  if (/몇\s*건|건수|집계|통계|비중|공수\s*합|표|차트|상위|추이|분포|비교|분석\s*결과|비율|얼마나/i.test(t)) {
    return null;
  }
  if (
    /권한\s*부여|계정\s*(발급|생성|만들)|실제\s*(처리|승인|반영)|직접\s*(처리|승인)|대신\s*(처리|신청|승인)|시스템에\s*반영/.test(t) ||
    (/(반영|승인|신청|부여|발급)\s*해\s*줘/.test(t) && !/건별|건\s*당/.test(t))
  ) {
    return "데이터 분석 결과 확인은 가능하나, 실제 처리는 **CULTURE&PEOPLE팀** 또는 관련 시스템 담당자에게 확인이 필요합니다.";
  }
  return null;
}

/** 인사·CULTURE&PEOPLE 맥락의 부서 집계 안내 */
function tryCulturePeopleAnalyticsHint(q: string, analytics: VocAnalytics): string | null {
  if (!/인사|채용|hr|culture|people|온보딩/i.test(q)) return null;
  if (!/부서|요청|건|집계|비중|현황|얼마|몇|비율|공수/.test(q)) return null;
  const hrDepts = analytics.byDepartment.filter((r) => /인사|채용|culture|people|hr/i.test(r.label));
  const lines =
    hrDepts.length > 0
      ? hrDepts
          .map((r) => `· **${r.label}**: ${r.count}건, 공수 합 ${r.effortHours}, 비중 ${r.sharePercent}%`)
          .join("\n")
      : "· 현재 스냅샷의 요청 부서 라벨에 **CULTURE&PEOPLE팀** 문자열과 동일한 항목은 없습니다. 인사·채용 계열 부서명이 포함된 행은 [분석 데이터]의 요청 부서별 집계에서 확인하세요.";
  return [
    "### 요약",
    "인사 관련 부서는 조직 표준상 **CULTURE&PEOPLE팀** 명칭을 우선 사용합니다. 아래는 [분석 데이터]의 **요청 부서** 집계 중 인사·채용 계열로 매칭된 행입니다.",
    "",
    "### 인사·채용 계열 부서",
    lines,
  ].join("\n");
}

/** 세부 패턴 매칭. null이면 다음 단계(키워드 검색·기본 안내)로 넘김 */
export function tryRuleBasedVocAnswer(
  question: string,
  analytics: VocAnalytics,
  tickets: SupportTicket[],
): string | null {
  const q = question.trim();
  if (!q) return null;

  const n = q.replace(/\s/g, "").toLowerCase();
  const s = analytics.summary;
  const m = inferMetrics(q);

  if (/도움|도와|help|예시|뭐.*물어|할수있|기능|사용법/.test(n)) {
    return fallbackVocChatIntro(analytics);
  }

  const actionReply = tryExecutionOutsideDataScope(q, n);
  if (actionReply) return actionReply;

  const hrHint = tryCulturePeopleAnalyticsHint(q, analytics);
  if (hrHint) return hrHint;

  if (/오늘|실시간|지금.*기준|현재시각/.test(n)) {
    return `이 화면의 데이터는 **고정된 스냅샷(목록·집계 일치)**이라 “오늘” 같은 실시간 날짜 기준으로는 답할 수 없습니다. 포함된 기간은 **${s.dateFrom ?? "?"} ~ ${s.dateTo ?? "?"}**입니다.`;
  }

  if (/요약|한번에|전체.*정리|개관|overview/i.test(n)) {
    const topSys = analytics.bySystem[0];
    const topAsg = analytics.byAssignee[0];
    return [
      "### 데이터 요약",
      `- 총 **${s.ticketCount}건**, 기간 **${s.dateFrom ?? "?"} ~ ${s.dateTo ?? "?"}**`,
      `- 공수 합 **${s.totalEffortHours}**, 건당 평균 **${s.avgEffortPerTicket}**, 공수 중앙값 **${medianEffort(tickets)}**`,
      `- 고유 시스템 ${s.uniqueSystems}개, 구분 유형 ${s.uniqueCategories}종, 채널 ${s.uniqueChannels}종`,
      `- 요청자 ${s.uniqueRequesters}명, 처리자 ${s.uniqueAssignees}명`,
      topSys
        ? `- 건수 최다 시스템: **${topSys.label}** (${topSys.count}건)`
        : "",
      topAsg
        ? `- 건수 최다 처리자: **${topAsg.label}** (${topAsg.count}건)`
        : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (
    /총.*건|몇건|전체.*요청|howmany|howmanytickets|total.*ticket/i.test(n) ||
    (/몇/.test(n) && /건|개/.test(n) && !/시스템|구분|채널|요청자|처리자|부서/.test(q))
  ) {
    if (m.count && !m.effort && !m.share && !/기간|날짜|범위|부터|까지/.test(q)) {
      return `**${s.ticketCount}건**입니다.`;
    }
    return `현재 데이터 기준 총 **${s.ticketCount}건**입니다. (기간 ${s.dateFrom ?? "?"} ~ ${s.dateTo ?? "?"})`;
  }

  if (/기간|언제부터|언제까지|날짜.*범위|period|daterange/i.test(n)) {
    return `집계 기간은 **${s.dateFrom ?? "알 수 없음"}** ~ **${s.dateTo ?? "알 수 없음"}**입니다.`;
  }

  if (/고유|몇가지|가지.*채널|가지.*구분|distinct/i.test(n)) {
    if (/요청자/.test(q))
      return `서로 다른 요청자는 **${s.uniqueRequesters}명**입니다.`;
    if (/처리자|담당/.test(q))
      return `서로 다른 처리자는 **${s.uniqueAssignees}명**입니다.`;
    if (/채널/.test(q)) return `서로 다른 요청 채널은 **${s.uniqueChannels}종**입니다.`;
    if (/구분|유형|카테고리/.test(q))
      return `서로 다른 요청 구분 유형은 **${s.uniqueCategories}종**입니다.`;
    if (/시스템/.test(q)) return `서로 다른 시스템은 **${s.uniqueSystems}개**입니다.`;
    return `고유 값: 시스템 **${s.uniqueSystems}개**, 요청 구분 **${s.uniqueCategories}종**, 채널 **${s.uniqueChannels}종**, 요청자 **${s.uniqueRequesters}명**, 처리자 **${s.uniqueAssignees}명**입니다.`;
  }

  if (/중앙값|median/i.test(n) && /공수/.test(q)) {
    return `처리 공수의 **중앙값**은 **${medianEffort(tickets)}**입니다.`;
  }

  if (/최대|가장크|가장높|많은.*공수|highest.*effort/i.test(n) && /공수/.test(q)) {
    const t = maxEffortTicket(tickets);
    if (!t) return "데이터가 없습니다.";
    if (m.effort && !m.count && !m.share) return `가장 큰 단일 공수는 **${t.effortHours}**입니다.`;
    const bits: string[] = [`**${t.effortHours}**`];
    if (m.count) bits.unshift(`${t.requestedDate}, ${t.system}, ${t.requestCategory}`);
    return `단일 건 기준 공수가 가장 큰 요청: ${bits.join(" · ")}입니다.`;
  }

  if (
    /최소|가장작|가장낮|적은.*공수|lowest.*effort/i.test(n) &&
    /공수/.test(q) &&
    !/처리자|담당|담당자|요청자|신청자|별\s*중|중\s*에서/.test(q)
  ) {
    const t = minEffortTicket(tickets);
    if (!t) return "데이터가 없습니다.";
    if (m.effort && !m.count && !m.share) return `가장 작은 단일 공수는 **${t.effortHours}**입니다.`;
    const bits: string[] = [`**${t.effortHours}**`];
    if (m.count) bits.unshift(`${t.requestedDate}, ${t.system}, ${t.requestCategory}`);
    return `단일 건 기준 공수가 가장 작은 요청: ${bits.join(" · ")}입니다.`;
  }

  if (/공수.*0|영.*공수|zeroeffort/i.test(n) || (/몇.*건/.test(n) && /공수.*없|공수0/.test(n))) {
    const z = tickets.filter((t) => t.effortHours === 0).length;
    if (m.count && !m.effort && !m.share) return `**${z}건**입니다.`;
    const pct = s.ticketCount ? Math.round((z / s.ticketCount) * 1000) / 10 : 0;
    return `공수가 **0**인 요청은 **${z}건**입니다. (전체 대비 **${pct}%**)`;
  }

  if (/평균/.test(q) && /공수/.test(q) && !/중앙/.test(q)) {
    if (m.effort && !m.count && !m.share) return `건당 평균 처리 공수는 **${s.avgEffortPerTicket}**입니다.`;
    return `건당 평균 처리 공수는 **${s.avgEffortPerTicket}**입니다. (합계 ${s.totalEffortHours} / ${s.ticketCount}건)`;
  }

  if (
    (/공수|effort|hours/i.test(n) && !/시스템별|구분별|채널별|요청자별|처리자별|부서별|일별|중앙|최대|최소|평균|0/.test(q)) ||
    (/합계/.test(q) && /공수/.test(q))
  ) {
    if (/평균/.test(q)) return `건당 평균 처리 공수는 **${s.avgEffortPerTicket}**입니다.`;
    if (/중앙/.test(q)) return `처리 공수 중앙값은 **${medianEffort(tickets)}**입니다.`;
    if (/합계|총|전체/.test(q) && !/평균|중앙/.test(q)) return `처리 공수 합계는 **${s.totalEffortHours}**입니다.`;
    return `처리 공수 합계는 **${s.totalEffortHours}**입니다.`;
  }

  const cmp = tryCompareSystems(q, analytics, m);
  if (cmp) return cmp;

  const pctSys = tryPercentForLabel(q, analytics.bySystem, "시스템");
  if (pctSys) return pctSys;
  const pctCat = tryPercentForLabel(q, analytics.byCategory, "요청 구분");
  if (pctCat) return pctCat;

  if (/가장적|가장적게|최소.*요청|quiet|적은날/.test(n) && /일|날|하루|day/i.test(q)) {
    return quietestDay(analytics, m);
  }

  if (/가장많|최다|1위|top|많이.*나온|busiest|peak/i.test(n) && /일|날|하루|day/i.test(q)) {
    return busiestDay(analytics, m);
  }

  if (/상위|top\s*\d|top\d|많은\s*\d/.test(q) || /top/i.test(n)) {
    const num = extractTopN(q, 5);
    if (/시스템/.test(q)) {
      return formatBreakdown(`시스템별 상위 ${num}개입니다.`, analytics.bySystem, num, m);
    }
    if (/구분|유형|카테고리/.test(q)) {
      return formatBreakdown(`요청 구분별 상위 ${num}개입니다.`, analytics.byCategory, num, m);
    }
    if (/채널/.test(q)) {
      return formatBreakdown(`채널별 상위 ${num}개입니다.`, analytics.byChannel, num, m);
    }
    if (/처리자|담당/.test(q)) {
      return formatBreakdown(`처리자별 상위 ${num}명입니다.`, analytics.byAssignee, num, m);
    }
    if (/요청자/.test(q)) {
      return formatBreakdown(`요청자별 상위 ${num}명입니다.`, analytics.byRequester, num, m);
    }
    if (/부서/.test(q)) {
      return formatBreakdown(`부서별 상위 ${num}개입니다.`, analytics.byDepartment, num, m);
    }
  }

  if (wantsSystemRemovalUsageHeuristic(n, q)) {
    return answerLeastCountVocUsageProxy(analytics.bySystem, "시스템", m, "시스템별 데이터가 없습니다.");
  }

  if (wantsChannelRemovalUsageHeuristic(n, q)) {
    return answerLeastCountVocUsageProxy(analytics.byChannel, "요청 채널", m, "채널별 데이터가 없습니다.");
  }

  if (wantsCategoryRemovalUsageHeuristic(n, q)) {
    return answerLeastCountVocUsageProxy(analytics.byCategory, "요청 구분", m, "요청 구분별 데이터가 없습니다.");
  }

  if (/적은|적게|하위|최소|least|bottom/i.test(n) && /시스템/.test(q)) {
    const rows = [...analytics.bySystem].reverse();
    const top = rows[0];
    if (!top) return "시스템별 데이터가 없습니다.";
    return `건수가 가장 적은 시스템은 **${top.label}**입니다. (${describeRowMetrics(top, m)})`;
  }

  if (wantsLeastEffortAssignee(n, q)) {
    return answerLeastByEffortSum(analytics.byAssignee, m, "처리자별 데이터가 없습니다.");
  }

  if (wantsLeastBusyAssigneeForRouting(n, q)) {
    return answerLeastAssigneeRoutingHeuristic(
      analytics.byAssignee,
      m,
      "처리자별 데이터가 없습니다.",
    );
  }

  if (
    (/처리자|담당|처리자별|assignee/i.test(q)) &&
    !(/공수/.test(q) && !/건수/.test(q)) &&
    leastCountPersonHint(n, q) &&
    !/일별|날짜|하루|요청이\s*가장\s*적|적었던\s*날|quiet/i.test(q)
  ) {
    return answerLeastByCount(
      "처리자",
      "처리",
      analytics.byAssignee,
      m,
      "처리자별 데이터가 없습니다.",
    );
  }

  if (
    (/가장많|최다|1위|최고|많이.*처리|바쁜/i.test(n) && (/처리자|담당/.test(q) || /누가/.test(q))) ||
    (/누가/.test(q) && /처리/.test(q))
  ) {
    const top = analytics.byAssignee[0];
    if (!top) return "처리자별 데이터가 없습니다.";
    return `처리 건수가 가장 많은 처리자는 **${top.label}**입니다. (${describeRowMetrics(top, m)})`;
  }

  if ((/가장많|최다|1위|많이.*요청/i.test(n) && /요청자/.test(q)) || (/누가/.test(q) && /요청/.test(q))) {
    const top = analytics.byRequester[0];
    if (!top) return "요청자별 데이터가 없습니다.";
    return `요청 건수가 가장 많은 요청자는 **${top.label}**입니다. (${describeRowMetrics(top, m)})`;
  }

  if (/가장많|최다|1위|top|많은.*시스템/i.test(n) && /시스템/.test(q)) {
    const top = analytics.bySystem[0];
    if (!top) return "시스템별 데이터가 없습니다.";
    return `요청 건수가 가장 많은 시스템은 **${top.label}**입니다. (${describeRowMetrics(top, m)})`;
  }

  if (/가장많|최다|1위/i.test(n) && (/구분|유형/.test(q) || /카테고리/i.test(n))) {
    const top = analytics.byCategory[0];
    if (!top) return "구분별 데이터가 없습니다.";
    return `건수가 가장 많은 요청 구분은 **${top.label}**입니다. (${describeRowMetrics(top, m)})`;
  }

  if (/부서.*미기재|미기재.*부서|부서없|부서.*없/.test(n)) {
    const row = analytics.byDepartment.find((r) => r.label === "(부서 미기재)");
    if (!row) return "부서 미기재 행이 집계에 없습니다.";
    return `부서 미기재로 집계된 요청은 ${describeRowMetrics(row, m)}입니다.`;
  }

  if (/부서별|요청부서|department/i.test(n)) {
    return formatBreakdown("요청 부서별 현황입니다.", analytics.byDepartment, 14, m);
  }

  if (
    (/요청자|신청자|요청자별/i.test(q)) &&
    !/처리자|담당|처리자별/.test(q) &&
    !(/공수/.test(q) && !/건수/.test(q)) &&
    leastCountPersonHint(n, q) &&
    !/일별|날짜|하루|요청이\s*가장\s*적|적었던\s*날|quiet/i.test(q)
  ) {
    return answerLeastByCount(
      "요청자",
      "요청",
      analytics.byRequester,
      m,
      "요청자별 데이터가 없습니다.",
    );
  }

  if (/요청자별|신청자별|who.*requested/i.test(n)) {
    return formatBreakdown("요청자별 현황입니다.", analytics.byRequester, 14, m);
  }

  if (/시스템별|어떤시스템|시스템.*많|bysystem/i.test(n) || (n.includes("시스템") && n.includes("분포"))) {
    return formatBreakdown("시스템별 현황입니다.", analytics.bySystem, 14, m);
  }

  if (/시스템.*공수|공수.*시스템/.test(n)) {
    return formatBreakdown("시스템별 건수·공수·비중입니다.", analytics.bySystem, 14, m);
  }

  if (/구분별|유형별|카테고리|요청구분|category/i.test(n)) {
    return formatBreakdown("요청 구분별 현황입니다.", analytics.byCategory, 14, m);
  }

  if (/채널별|접수채널|channel/i.test(n)) {
    return formatBreakdown("요청 채널별 현황입니다.", analytics.byChannel, 14, m);
  }

  if (/처리자별|담당자별|assignee/i.test(n)) {
    return formatBreakdown("처리자별 현황입니다.", analytics.byAssignee, 14, m);
  }

  if (/일별|추이|트렌드|trend|daily/i.test(n)) {
    const fmt = (d: (typeof analytics.dailyTrend)[0]) => {
      const bits: string[] = [`· ${d.date}`];
      if (m.count) bits.push(`${d.count}건`);
      if (m.effort) bits.push(`공수 ${d.effortHours}`);
      return bits.join(": ");
    };
    const head = analytics.dailyTrend.slice(0, 6).map(fmt).join("\n");
    const tail = analytics.dailyTrend.slice(-6).map(fmt).join("\n");
    return `일별 일부입니다.\n**시작 쪽**\n${head}\n…\n**끝 쪽**\n${tail}\n\n전체 일자는 화면의 「일별 건수·공수」 차트·집계를 참고하세요.`;
  }

  if (/처리자|담당|assignee/i.test(q) && !/별|누가|최다|상위/.test(q)) {
    const hits = findRowsByLabelInQuestion(q, analytics.byAssignee);
    if (hits[0]) {
      const row = hits[0]!;
      return answerEntityLine("처리자", row.label, row, m);
    }
  }

  if (/요청자|신청자/i.test(q) && !/별|누가|최다|상위/.test(q)) {
    const hits = findRowsByLabelInQuestion(q, analytics.byRequester);
    if (hits[0]) {
      const row = hits[0]!;
      return answerEntityLine("요청자", row.label, row, m);
    }
  }

  for (const row of analytics.byChannel) {
    const compactLabel = row.label.replace(/\s/g, "");
    if (
      n === compactLabel ||
      q.trim() === row.label ||
      (q.includes(row.label) && /채널|접수|메일|메신저|VOC|유선|결재/.test(q))
    ) {
      return answerEntityLine("요청 채널", row.label, row, m);
    }
  }

  for (const row of analytics.bySystem) {
    if (q.includes(row.label)) {
      return answerEntityLine("시스템", row.label, row, m);
    }
  }

  for (const row of analytics.byCategory) {
    if (q.includes(row.label)) {
      return answerEntityLine("요청 구분", row.label, row, m);
    }
  }

  for (const row of analytics.byDepartment) {
    if (q.includes(row.label)) {
      return answerEntityLine("요청 부서", row.label, row, m);
    }
  }

  for (const row of analytics.byAssignee) {
    if (q.includes(row.label) && !/요청자/.test(q)) {
      return answerEntityLine("처리자", row.label, row, m);
    }
  }

  for (const row of analytics.byRequester) {
    if (q.includes(row.label)) {
      return answerEntityLine("요청자", row.label, row, m);
    }
  }

  return null;
}

function groundedDefaultReply(question: string, analytics: VocAnalytics): string {
  const s = analytics.summary;
  return [
    "질문을 데이터 스냅샷만으로 해석하기 어렵습니다. 아래는 **확실한 수치**입니다.",
    "",
    `- 총 ${s.ticketCount}건, 기간 ${s.dateFrom ?? "?"} ~ ${s.dateTo ?? "?"}`,
    `- 공수 합 ${s.totalEffortHours}, 평균 ${s.avgEffortPerTicket}`,
    `- 시스템 ${s.uniqueSystems}개, 구분 ${s.uniqueCategories}종, 채널 ${s.uniqueChannels}종`,
    "",
    `다시 질문해 주실 때는 **키워드**(시스템명, 사람 이름, 메일/메신저 등)를 넣거나,`,
    "「시스템별로 알려줘」「요청이 가장 많았던 날은?」「상위 3개 시스템」처럼 물어보시면 정확히 집계해 드립니다.",
    "「시스템 중 뭘 없애도 될까?」「채널 통합 검토할 때 뭐부터?」처럼 물어보시면, **VOC 건수 최소** 기준으로 휴리스틱 안내를 드립니다.",
    "",
    `_(원문 일부: ${question.slice(0, 80)}${question.length > 80 ? "…" : ""})_`,
  ].join("\n");
}

/** 규칙·키워드 검색·기본 안내까지 포함해 항상 문자열 반환 (할루시네이션 없음) */
export function resolveVocChatRulesAnswer(
  question: string,
  analytics: VocAnalytics,
  tickets: SupportTicket[],
): string {
  const direct = tryRuleBasedVocAnswer(question, analytics, tickets);
  if (direct) return direct;
  const mk = inferMetrics(question);
  const kw = tryKeywordTicketSearch(question, tickets, mk);
  if (kw) return kw;
  return groundedDefaultReply(question, analytics);
}

export function fallbackVocChatIntro(analytics: VocAnalytics): string {
  const s = analytics.summary;
  return [
    "### 이 챗봇에 물을 수 있는 예시 (현재 데이터 기준)",
    "",
    "**건수·기간·공수**",
    "· 총 요청 몇 건이야? / 기간이 언제부터 언제야?",
    "· 공수 합계·평균·중앙값 알려줘 / 공수 0인 건 몇 개야?",
    "· 공수가 가장 크고 작은 요청은?",
    "",
    "**순위·비교·담당자**",
    "· 시스템별(또는 구분·채널·처리자·요청자·부서별)로 알려줘",
    "· 상위 5개 시스템 / 처리 건이 가장 많은 사람은?",
    "· 처리 건수·공수 합이 가장 적은 처리자는? / 방문승인 누구한테 물어보면 빨리 받을까?",
    "· 시스템(또는 채널·요청 구분) 중 없애도 될 만한 건? → VOC 건수가 가장 적은 항목(휴리스틱)",
    "· 요청이 가장 많았던 날·가장 적었던 날은?",
    "· 그룹웨어와 경비정산 비교해 줘 (둘 다 이름이 들어가면 됩니다)",
    "· 그룹웨어가 전체의 몇 %야?",
    "",
    "**이름·키워드**",
    "· (이름)·(시스템명)·메일·메신저 등 단어가 들어간 요청 찾아줘",
    "· 부서 미기재는 몇 건이야?",
    "",
    "**인사·실행 안내**",
    "· 인사 관련 부서 질의 시 **CULTURE&PEOPLE팀** 표기를 우선합니다(스냅샷 부서 라벨과 다를 수 있음).",
    "· 권한 부여·계정 발급 등 **실제 실행**은 CULTURE&PEOPLE팀 또는 시스템 담당자에게 확인이 필요합니다.",
    "",
    `_데이터: ${s.ticketCount}건, ${s.dateFrom ?? "?"} ~ ${s.dateTo ?? "?"}_`,
    "",
    "더 복잡한 해석은 서버에 `OPENAI_API_KEY`를 설정하면 같은 데이터 위에서 AI가 답합니다.",
  ].join("\n");
}
