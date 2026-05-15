import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** 저장된 챗봇 질문–답변 히스토리 조회 (DB 연동 후 분석·대시보드용) */
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") ?? "50", 10) || 50));
    const offset = Math.max(0, parseInt(searchParams.get("offset") ?? "0", 10) || 0);

    const [items, total] = await Promise.all([
      prisma.vocChatTurn.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
        select: {
          id: true,
          userMessage: true,
          assistantMessage: true,
          mode: true,
          llmModel: true,
          createdAt: true,
        },
      }),
      prisma.vocChatTurn.count(),
    ]);

    return NextResponse.json({ items, total, limit, offset });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return NextResponse.json(
      { error: "히스토리를 읽지 못했습니다.", detail: msg },
      { status: 503 },
    );
  }
}
