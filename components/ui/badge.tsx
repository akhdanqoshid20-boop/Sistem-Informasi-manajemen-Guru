import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "bg-muted text-muted-foreground",
  navy: "bg-primary text-white",
  sky: "bg-secondary text-secondary-foreground",
  green: "bg-accent-soft text-accent-ink",
  amber: "bg-warning-soft text-warning-ink",
  red: "bg-danger-soft text-danger-ink",
  violet: "bg-violet-soft text-violet-ink",
};
export type Tone = keyof typeof tones;

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold", tones[tone], className)}>{children}</span>;
}
