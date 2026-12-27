import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-navy-deep",
        accent: "bg-accent-ink text-white hover:bg-[#034a31]",
        outline: "border border-input bg-card text-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#d0e8f8]",
        danger: "bg-danger text-white hover:bg-danger-ink",
        dangerGhost: "text-danger hover:bg-danger-soft",
        link: "text-sky underline-offset-4 hover:underline",
      },
      size: { default: "h-10 px-4", sm: "h-9 px-3", lg: "h-12 px-6 text-base", icon: "size-10", iconSm: "size-9" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

type Props = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean; pending?: boolean };

export function Button({ className, variant, size, asChild, pending, children, disabled, type = "button", ...props }: Props) {
  const cls = cn(buttonVariants({ variant, size }), className);
  if (asChild) return <Slot.Root className={cls} {...props}>{children}</Slot.Root>;
  return (
    <button type={type} className={cls} disabled={disabled || pending} aria-busy={pending || undefined} {...props}>
      {pending && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
