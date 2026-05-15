"use client";

import { useCallback, useRef, useState } from "react";

type Role = "user" | "assistant";
type Msg = { role: Role; content: string };

/** 자주 묻는 질문 — 칩에는 짧은 단어, 전송에는 전체 문장 */
const QUICK_PROMPTS: { label: string; query: string }[] = [
  { label: "총 건수", query: "총 요청이 몇 건이야?" },
  { label: "집계 기간", query: "집계 기간이 언제부터 언제야?" },
  { label: "공수 합계", query: "처리 공수 합계 알려줘" },
  { label: "시스템별", query: "시스템별로 알려줘" },
  { label: "처리자별", query: "처리자별로 알려줘" },
  { label: "빨리 받으려면", query: "누구한테 물어보면 가장 빨리 처리받을 수 있을까?" },
  { label: "정리 후보", query: "시스템 중에 무엇을 없애도 될까?" },
  { label: "많았던 날", query: "요청이 가장 많았던 날은?" },
  { label: "요약", query: "데이터 요약해줘" },
];

const WELCOME: Msg = {
  role: "assistant",
  content:
    "현재 페이지와 **동일한 집계·목록 데이터**만 사용해 답합니다 (추측 없음).\n\n" +
    "질문에 적은 **건수·공수·비중**만 골라 답합니다. (예: 「메신저 **건수**」→ 건수만)\n" +
    "「누구한테 물어보면 빨리 처리·승인받을까?」같은 질문은 **처리 건수가 가장 적은 처리자** 기준으로 안내합니다 (SLA는 데이터에 없음).\n" +
    "「시스템·채널·요청 구분 중 뭘 없애도 될까?」같은 **정리·통합** 질문은 **VOC 건수가 가장 적은 항목**을 휴리스틱으로 안내합니다 (실제 이용량은 데이터에 없음).\n" +
    "예: 총 건수·기간, 공수 합/평균/중앙값/0건 수, 시스템·구분·채널·처리자·요청자·부서별 표, 상위 N, 가장 많은/적은 날, 두 시스템 비교, 비율 %, 이름·키워드로 건 검색 등.\n" +
    "`OPENAI_API_KEY`가 있으면 같은 데이터 위에서 더 자유로운 문장 질문도 됩니다.",
};

export function VocAnalysisChatbot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const scrollBottom = useCallback(() => {
    requestAnimationFrame(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
    });
  }, []);

  const deliver = useCallback(
    async (next: Msg[]) => {
      setMessages(next);
      setLoading(true);
      scrollBottom();
      try {
        const res = await fetch("/api/voc-chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: next }),
        });
        const data = (await res.json()) as { reply?: string; error?: string; mode?: string };

        if (!res.ok) {
          throw new Error(data.error ?? `요청 실패 (${res.status})`);
        }
        if (!data.reply) throw new Error("응답 형식이 올바르지 않습니다.");
        const replyText = data.reply;

        setMessages((prev) => [...prev, { role: "assistant", content: replyText }]);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "오류가 발생했습니다.";
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: `죄송합니다. 처리하지 못했습니다.\n\n${msg}` },
        ]);
      } finally {
        setLoading(false);
        scrollBottom();
      }
    },
    [scrollBottom],
  );

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    await deliver([...messages, { role: "user", content: text }]);
  }, [input, loading, messages, deliver]);

  const sendQuick = useCallback(
    async (query: string) => {
      const t = query.trim();
      if (!t || loading) return;
      await deliver([...messages, { role: "user", content: t }]);
    },
    [loading, messages, deliver],
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-50 rounded-full bg-spotify-green px-5 py-3 text-sm font-bold text-black shadow-spotify transition hover:scale-[1.02] hover:bg-spotify-green-hover"
      >
        {open ? "챗봇 닫기" : "분석 챗봇"}
      </button>

      {open ? (
        <div className="fixed bottom-20 right-5 z-50 flex w-[min(100vw-2.5rem,22rem)] flex-col overflow-hidden rounded-lg bg-spotify-surface shadow-spotify ring-1 ring-spotify-border-mid">
          <div className="border-b border-spotify-border bg-spotify-raised px-3 py-2.5">
            <p className="text-sm font-bold text-white">분석 데이터 Q&amp;A</p>
            <p className="text-xs text-spotify-muted">이 페이지 집계·목록과 동일한 데이터</p>
            <div className="mt-2 flex flex-wrap gap-1.5" role="toolbar" aria-label="자주 묻는 질문">
              {QUICK_PROMPTS.map(({ label, query }) => (
                <button
                  key={query}
                  type="button"
                  disabled={loading}
                  onClick={() => void sendQuick(query)}
                  className="rounded-full border border-spotify-border-mid bg-spotify-surface px-2.5 py-1 text-[11px] font-semibold text-spotify-muted transition hover:border-spotify-green hover:text-white disabled:opacity-40"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div
            ref={listRef}
            className="max-h-[min(50vh,320px)] space-y-3 overflow-y-auto bg-spotify-black/40 px-3 py-3 text-sm"
          >
            {messages.map((m, i) => (
              <div
                key={`${i}-${m.role}`}
                className={
                  m.role === "user"
                    ? "ml-6 rounded-lg bg-spotify-card px-3 py-2 text-white ring-1 ring-spotify-border"
                    : "mr-4 whitespace-pre-wrap rounded-lg bg-spotify-raised px-3 py-2 text-spotify-muted ring-1 ring-spotify-border"
                }
              >
                {m.content}
              </div>
            ))}
            {loading ? (
              <p className="text-xs text-spotify-subtle" aria-live="polite">
                답변 생성 중…
              </p>
            ) : null}
          </div>

          <div className="border-t border-spotify-border bg-spotify-surface p-2">
            <div className="flex gap-2">
              <textarea
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder="질문을 입력… (Enter 전송, Shift+Enter 줄바꿈)"
                className="min-h-[2.75rem] flex-1 resize-none rounded-full border border-spotify-border-mid bg-spotify-raised px-4 py-2 text-sm text-white placeholder:text-spotify-subtle outline-none ring-0 focus:border-white focus:ring-1 focus:ring-white/20"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => void send()}
                disabled={loading || !input.trim()}
                className="self-end rounded-full bg-spotify-green px-4 py-2 text-sm font-bold text-black disabled:opacity-40 hover:bg-spotify-green-hover"
              >
                전송
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
