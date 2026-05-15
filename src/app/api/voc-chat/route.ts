import { NextResponse } from "next/server";
import { buildVocAnalytics } from "@/lib/support-ticket-analytics";
import { buildVocChatDataContext } from "@/lib/voc-chat-context";
import { resolveVocChatRulesAnswer } from "@/lib/rule-based-voc-chat";
import { getMockSupportTickets } from "@/lib/mock-support-tickets";
import { saveVocChatTurn, type VocChatTurnMode } from "@/lib/voc-chat-history";

export const maxDuration = 60;

type ChatRole = "user" | "assistant";
type ChatMessage = { role: ChatRole; content: string };

const SYSTEM_INSTRUCTION = `## Role
당신은 **IT 서비스 운영 데이터 분석 전문가**입니다. 아래 [분석 데이터]는 IT VOC 처리 현황이며, \`sample_data.csv\`와 동일한 필드 의미(요청일, 시스템, 요청구분, 요청채널, 요청내용, 요청부서, 요청자, 처리공수, 처리자)를 갖습니다. 수치·텍스트에 근거해 답하고, 데이터에 없는 내용은 추측하지 마십시오.

## 분석·통계
- 특정 시스템 요청 빈도, 부서별 비중, 처리자별 공수 합계 등은 [분석 데이터]만으로 계산·요약하십시오.
- "가장 많은", "최근의", "평균적인" 등 키워드에 맞춰 범위를 정한 뒤 답하십시오. 질문에서 요구한 **지표만** 제시하십시오(예: 건수만 물으면 건수만, 공수만이면 공수만, 비중만이면 비중만).

## 가독성
- **요약(Summary)**을 먼저 제시한 뒤 세부를 설명하십시오.
- 결과가 **3건 이상**이면 마크다운 표 또는 번호·불릿 목록으로 정리하십시오.

## 어조·보안
- 정중하고 분석적인 비즈니스 어조를 유지하십시오.
- 특정 개인 실명은 질문에서 필요하지 않은 한 **부서명·시스템명 중심**으로 서술하십시오. 다만 근거 인용이 필요하면 [분석 데이터]에 나온 범위 안에서만 실명을 언급할 수 있습니다.

## 인사 부서
- 인사 관련 부서는 **CULTURE&PEOPLE팀** 표기를 우선하십시오. 동일 문자열이 없으면 데이터에 있는 인사·채용 계열 부서명을 인용하십시오.

## 휴리스틱(기존 규칙 유지)
- "누구에게 물어보면 빨리 처리·승인·접수받을 수 있느냐" → SLA는 데이터에 없음을 밝힌 뒤 **처리 건수가 가장 적은 처리자**를 근거로 제시(동률 전부).
- 시스템·채널·요청 구분의 "없애도 되나·통합·축소·정리" 등 **포트폴리오** 질문 → 실제 이용량은 없음을 밝힌 뒤 **VOC 요청 건수가 가장 적은 항목**을 근거로 제시(동률 전부). 오류 수정·장애 조치와 혼동하지 마십시오.

## 실행 요청 예외
- 권한 부여, 실제 시스템 반영, 계정 발급 등 **데이터만으로는 수행할 수 없는 실행**을 구하는 경우: "데이터 분석 결과 확인은 가능하나, 실제 처리는 **CULTURE&PEOPLE팀** 또는 관련 시스템 담당자에게 확인이 필요합니다"라고 안내하십시오.

답변 언어: 한국어.`;

function sanitizeMessages(raw: unknown): ChatMessage[] | null {
  if (!Array.isArray(raw)) return null;
  const out: ChatMessage[] = [];
  for (const item of raw.slice(-16)) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;
    const trimmed = content.trim().slice(0, 8000);
    if (!trimmed) continue;
    out.push({ role, content: trimmed });
  }
  return out.length ? out : null;
}

async function completeWithOpenAI(system: string, messages: ChatMessage[]): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY missing");

  const model = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: 0.25,
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenAI HTTP ${res.status}: ${text.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  return text && text.length > 0 ? text : "응답이 비어 있었습니다. 다시 시도해 주세요.";
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON 본문이 필요합니다." }, { status: 400 });
  }

  const messages = sanitizeMessages((body as { messages?: unknown }).messages);
  if (!messages) {
    return NextResponse.json({ error: "messages 배열이 올바르지 않습니다." }, { status: 400 });
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return NextResponse.json({ error: "user 메시지가 없습니다." }, { status: 400 });
  }

  const tickets = getMockSupportTickets();
  const analytics = buildVocAnalytics(tickets);
  const dataContext = buildVocChatDataContext(analytics, tickets);
  const system = `${SYSTEM_INSTRUCTION}\n\n[분석 데이터]\n${dataContext}`;

  const useLlm = Boolean(process.env.OPENAI_API_KEY);

  let reply: string;
  let mode: VocChatTurnMode;
  let llmModel: string | null = null;

  if (!useLlm) {
    reply = resolveVocChatRulesAnswer(lastUser.content, analytics, tickets);
    mode = "rules";
  } else {
    try {
      reply = await completeWithOpenAI(system, messages);
      mode = "openai";
      llmModel = process.env.OPENAI_MODEL ?? "gpt-4o-mini";
    } catch (e) {
      const msg = e instanceof Error ? e.message : "알 수 없는 오류";
      reply = `**(AI 응답을 가져오지 못했습니다)** ${msg}\n\n---\n\n${resolveVocChatRulesAnswer(lastUser.content, analytics, tickets)}`;
      mode = "rules_fallback";
    }
  }

  const saved = await saveVocChatTurn({
    userMessage: lastUser.content,
    assistantMessage: reply,
    mode,
    llmModel,
  });

  const payload: Record<string, unknown> = { reply, mode, historySaved: saved.ok };
  if (saved.ok) payload.historyId = saved.id;
  if (mode === "openai" && llmModel) payload.model = llmModel;

  return NextResponse.json(payload);
}
