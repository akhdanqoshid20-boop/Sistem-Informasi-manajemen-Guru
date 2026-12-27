"use client";

import { CheckCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/utils";
import { markNotificationsRead } from "../actions";

export function ReadAll() {
  const { pending, run } = useAction();
  return <Button variant="outline" pending={pending} onClick={() => run(() => markNotificationsRead())}>{!pending && <CheckCheck />} Tandai semua dibaca</Button>;
}
export function NotificationRow({ id, title, body, link, unread, time }: { id: string; title: string; body: string; link: string | null; unread: boolean; time: string }) {
  const router = useRouter();
  const { run } = useAction();
  return (
    <li>
      <button type="button" className={cn("flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-muted/50", unread && "bg-secondary/50")}
        onClick={() => { const go = () => { if (link) router.push(link); }; if (unread) run(() => markNotificationsRead(id), { onSuccess: go }); else go(); }}>
        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-sky" : "bg-transparent")}>{unread && <span className="sr-only">Belum dibaca</span>}</span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">{title}</span><span className="block text-sm text-muted-foreground">{body}</span></span>
        <span className="shrink-0 text-xs text-muted-foreground">{time}</span>
      </button>
    </li>
  );
}
