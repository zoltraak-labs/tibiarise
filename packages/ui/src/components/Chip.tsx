import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { cn } from "../utils/cn";

const chipVariants = cva(
  "inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full border-0 font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
  {
    variants: {
      tone: {
        soft: "bg-paper-3 text-ink",
        surface: "bg-paper-2 text-ink shadow-[var(--shadow)]",
        accent: "bg-voc-tint text-voc-text",
        brand: "bg-brand-tint text-brand-text",
        gold: "bg-gold-tint text-gold-text",
        danger: "bg-paper-3 text-danger",
        muted: "bg-paper-3 text-ink-2",
      },
      size: {
        sm: "px-2.5 py-1 text-xs font-medium",
        md: "px-3 py-[5px] text-[13px]",
      },
      interactive: {
        true: "relative cursor-pointer transition-transform duration-150 after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-[''] hover:opacity-85 active:scale-[0.96]",
        false: "",
      },
      selected: {
        true: "bg-ink text-paper",
        false: "",
      },
    },
    defaultVariants: {
      tone: "soft",
      size: "md",
      interactive: false,
      selected: false,
    },
  },
);

export interface ChipProps
  extends Omit<React.HTMLAttributes<HTMLElement>, "color">,
    Omit<VariantProps<typeof chipVariants>, "interactive"> {
  /** Render the child element (a link) with chip styling. */
  asChild?: boolean;
  /** Small coloured dot before the label (vocation, charm element). */
  dot?: string;
  /** Leading icon or avatar. */
  icon?: React.ReactNode;
}

/**
 * Pill chip (spec §2.5). Static by default; with `onClick` it becomes a
 * toggle button that exposes `selected` through aria-pressed, keeping a
 * 44px tall hit area.
 */
export const Chip = React.forwardRef<HTMLElement, ChipProps>(
  (
    {
      className,
      tone,
      size,
      selected,
      asChild = false,
      dot,
      icon,
      children,
      onClick,
      ...props
    },
    ref,
  ) => {
    const interactive = Boolean(onClick) || asChild;
    const Comp = (onClick ? "button" : "span") as "span";
    const buttonProps =
      !asChild && onClick
        ? { type: "button" as const, "aria-pressed": selected ?? undefined }
        : {};
    const classes = cn(
      chipVariants({ tone, size, selected, interactive }),
      className,
    );

    if (asChild) {
      return (
        <Slot ref={ref} className={classes} onClick={onClick} {...props}>
          {children}
        </Slot>
      );
    }

    return (
      <Comp
        ref={ref}
        className={classes}
        onClick={onClick}
        {...buttonProps}
        {...props}
      >
        {dot && (
          <span
            aria-hidden="true"
            className="size-2 shrink-0 rounded-full"
            style={{ background: dot }}
          />
        )}
        {icon}
        {children}
      </Comp>
    );
  },
);

Chip.displayName = "Chip";

export { chipVariants };
