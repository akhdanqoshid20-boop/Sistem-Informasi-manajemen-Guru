"use client";

import { X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Dialog({ open, onOpenChange, title, description, children, className, side }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode;
  children: ReactNode; className?: string; side?: "left";
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-navy-deep/55 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <D.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "fixed z-50 bg-card shadow-2xl outline-none data-[state=open]:animate-in",
            side === "left"
              ? "inset-y-0 left-0 w-72 overflow-y-auto data-[state=open]:slide-in-from-left"
              : "inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-2xl p-5 data-[state=open]:slide-in-from-bottom-4 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-2rem)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:p-6",
            className,
          )}
        >
          <div className={side ? "sr-only" : "mb-5 pr-10"}>
            <D.Title className="text-lg font-bold">{title}</D.Title>
            {description && <D.Description className="mt-1 text-sm text-muted-foreground">{description}</D.Description>}
          </div>
          {children}
          <D.Close className={cn("absolute right-4 top-4 rounded-md p-1.5 text-muted-foreground hover:bg-muted", side && "text-white hover:bg-white/10")} aria-label="Tutup">
            <X className="size-5" />
          </D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{children}</div>;
}
