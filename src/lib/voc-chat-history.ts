import { prisma } from "@/lib/prisma";

export type VocChatTurnMode = "rules" | "openai" | "rules_fallback";

export async function saveVocChatTurn(input: {
  userMessage: string;
  assistantMessage: string;
  mode: VocChatTurnMode;
  llmModel?: string | null;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const row = await prisma.vocChatTurn.create({
      data: {
        userMessage: input.userMessage,
        assistantMessage: input.assistantMessage,
        mode: input.mode,
        llmModel: input.llmModel ?? null,
      },
      select: { id: true },
    });
    return { ok: true, id: row.id };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[saveVocChatTurn]", msg);
    return { ok: false, error: msg };
  }
}
