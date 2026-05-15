import type {
  IsoDateString,
  RequestCategory,
  RequestChannel,
  SupportSystem,
  SupportTicket,
} from "@/types/data";

const SYSTEMS: SupportSystem[] = [
  "그룹웨어",
  "경비정산",
  "W-IRIS",
  "PIS",
  "WQMS",
  "VOC",
  "WMS",
  "TIES",
  "방문객",
  "인감관리",
  "WLAW",
  "알람메일",
];

const CATEGORIES: RequestCategory[] = [
  "문의",
  "권한",
  "오류",
  "데이터보정",
  "개선",
  "기타",
  "데이터산출",
];

const CHANNELS: RequestChannel[] = [
  "메일",
  "메신저",
  "IT VOC",
  "유선",
  "결재-그룹웨어",
];

const DEPARTMENTS = [
  "인사 G",
  "회계 G",
  "채용 G",
  "정보보안 G",
  "양산제조 G",
  null,
] as const;

const REQUESTERS = [
  "김현정",
  "박정열",
  "유승연",
  "김수진",
  "정다운",
  "곱재식",
];

const ASSIGNEES = [
  "이규만",
  "권민경",
  "김단아",
  "김응천",
  "황용연",
  "김휴진",
];

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]!;
}

function isoDateFromSeed(base: IsoDateString, dayOffset: number): IsoDateString {
  const [y, m, d] = base.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + dayOffset));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}` as IsoDateString;
}

const BASE_DATE: IsoDateString = "2026-01-05";

const MSG_MESSENGER = "메신저로접수된문의입니다.";
const MSG_PORTAL = "메일/포털을통해접수되었습니다.";
const MSG_DEPT_PREFIX = "요청부서:";
const MSG_NO_DEPT = "부서 미기재";
const MSG_HANDLE = "처리";

/** Deterministic pseudo-random tickets shaped like the CSV domain */
export function createMockSupportTickets(count = 48, seed = 20260105): SupportTicket[] {
  const rng = mulberry32(seed);
  const items: SupportTicket[] = [];

  for (let i = 0; i < count; i++) {
    const system = pick(rng, SYSTEMS);
    const requestCategory = pick(rng, CATEGORIES);
    const requestChannel = pick(rng, CHANNELS);
    const department = pick(rng, DEPARTMENTS);
    const requesterName = pick(rng, REQUESTERS);
    const assigneeName = pick(rng, ASSIGNEES);
    const effortHours = Math.round(rng() * 40) / 100;
    const requestedDate = isoDateFromSeed(BASE_DATE, Math.floor(rng() * 90));
    const createdAt = `${requestedDate}T09:00:00.000Z`;
    const updatedAt = `${requestedDate}T18:00:00.000Z`;

    const description = [
      `[${system}] ${requestCategory} ${MSG_HANDLE}`,
      requestChannel === "메신저" ? MSG_MESSENGER : MSG_PORTAL,
      department ? `${MSG_DEPT_PREFIX} ${department}` : MSG_NO_DEPT,
    ].join(" ");

    items.push({
      id: `mock-${seed}-${i + 1}`,
      requestedDate,
      system,
      requestCategory,
      requestChannel,
      description,
      department,
      requesterName,
      effortHours,
      assigneeName,
      createdAt,
      updatedAt,
    });
  }

  return items.sort(
    (a, b) => new Date(b.requestedDate).getTime() - new Date(a.requestedDate).getTime(),
  );
}

/** Singleton cache for RSC / SSR reuse within a process */
let cached: SupportTicket[] | null = null;

export function getMockSupportTickets(): SupportTicket[] {
  if (!cached) cached = createMockSupportTickets();
  return cached;
}

export function getMockSupportTicketById(id: string): SupportTicket | undefined {
  return getMockSupportTickets().find((t) => t.id === id);
}
