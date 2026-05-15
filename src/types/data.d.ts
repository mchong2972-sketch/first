/**
 * Domain types for IT support / VOC request intake (요청 로그).
 * Derived from sample_data.csv column semantics.
 */

/** YYYY-MM-DD as stored in source exports */
export type IsoDateString = `${number}-${number}-${number}`;

/** Known systems appearing in the sample (open string for future systems) */
export type SupportSystem =
  | "그룹웨어"
  | "경비정산"
  | "펌뱅킹"
  | "eHR"
  | "인감관리"
  | "TIES"
  | "방문객"
  | "W Channel"
  | "W-IRIS"
  | "알람메일"
  | "GW API"
  | "WLAW"
  | "PIS"
  | "WQMS"
  | "VOC"
  | "WMS"
  | "IT VOC (시스템)"
  | "WISE"
  | "WSHE"
  | "미니교육"
  | "회의록"
  | "특허관리"
  | (string & {});

export type RequestCategory =
  | "데이터보정"
  | "기타"
  | "권한"
  | "오류"
  | "개선"
  | "문의"
  | "데이터산출"
  | (string & {});

export type RequestChannel =
  | "메일"
  | "메신저"
  | "결재-그룹웨어"
  | "IT VOC"
  | "유선"
  | (string & {});

/** Single intake row after normalization */
export interface SupportTicket {
  /** Stable surrogate key (DB would use UUID or serial) */
  id: string;
  requestedDate: IsoDateString;
  system: SupportSystem;
  requestCategory: RequestCategory;
  requestChannel: RequestChannel;
  /** Free-text body; may contain commas/quotes in CSV */
  description: string;
  /** Optional: CSV has blank department in some rows */
  department: string | null;
  requesterName: string;
  /** Person-hours / effort (처리공수), 0 allowed */
  effortHours: number;
  assigneeName: string;
  createdAt: string;
  updatedAt: string;
}

/** List filters for MVP list/search */
export interface SupportTicketListFilter {
  system?: string;
  requestCategory?: string;
  requestChannel?: string;
  assigneeName?: string;
  fromDate?: IsoDateString;
  toDate?: IsoDateString;
  q?: string;
}

export interface SupportTicketListResult {
  items: SupportTicket[];
  total: number;
}

/** Payloads for Server Actions (create/update) */
export type SupportTicketCreateInput = Omit<
  SupportTicket,
  "id" | "createdAt" | "updatedAt"
>;

export type SupportTicketUpdateInput = Partial<SupportTicketCreateInput>;
