import Link from "next/link";
import { notFound } from "next/navigation";
import { SupportTicketDetail } from "@/components/SupportTicketDetail";
import { getMockSupportTicketById } from "@/lib/mock-support-tickets";

type Props = { params: Promise<{ id: string }> };

export default async function RequestDetailPage({ params }: Props) {
  const { id } = await params;
  const ticket = getMockSupportTicketById(id);
  if (!ticket) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex text-sm font-bold text-spotify-green transition hover:text-spotify-green-hover"
      >
        ← 목록으로
      </Link>
      <SupportTicketDetail ticket={ticket} />
    </div>
  );
}
