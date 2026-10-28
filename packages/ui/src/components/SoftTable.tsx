import type * as React from "react";
import { cn } from "../utils/cn";

/**
 * Soft table (spec §2.5): no borders, alternate rows filled with the soft
 * token, 12px rounded ends on the first and last cell, horizontal scroll on
 * narrow screens. Compose with SoftTableHead/Body/Row/HeaderCell/Cell.
 */
export function SoftTable({
  className,
  containerClassName,
  minWidth = 520,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement> & {
  containerClassName?: string;
  /** Minimum table width before the container scrolls. */
  minWidth?: number;
}) {
  return (
    <div className={cn("w-full overflow-x-auto", containerClassName)}>
      <table
        className={cn(
          "w-full border-separate border-spacing-x-0 border-spacing-y-1 text-sm [font-variant-numeric:tabular-nums]",
          className,
        )}
        style={{ minWidth }}
        {...props}
      />
    </div>
  );
}

export function SoftTableHead(
  props: React.HTMLAttributes<HTMLTableSectionElement>,
) {
  return <thead {...props} />;
}

export function SoftTableBody({
  className,
  striped = true,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement> & { striped?: boolean }) {
  return (
    <tbody
      className={cn(
        "[&>tr>td:first-child]:rounded-l-[12px] [&>tr>td:last-child]:rounded-r-[12px]",
        striped && "[&>tr:nth-child(odd)>td]:bg-paper-3",
        className,
      )}
      {...props}
    />
  );
}

export function SoftTableRow({
  className,
  interactive = false,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement> & {
  /** Hover state for rows that open a detail on click. */
  interactive?: boolean;
}) {
  return (
    <tr
      className={cn(
        interactive &&
          "cursor-pointer [&>td]:transition-colors hover:[&>td]:bg-paper-4",
        className,
      )}
      {...props}
    />
  );
}

export function SoftTableHeaderCell({
  className,
  align = "left",
  ...props
}: React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "right" | "center";
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-3.5 py-1.5 text-xs font-medium text-ink-2",
        align === "right" && "text-right",
        align === "center" && "text-center",
        align === "left" && "text-left",
        className,
      )}
      {...props}
    />
  );
}

export function SoftTableCell({
  className,
  align = "left",
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "right" | "center";
}) {
  return (
    <td
      className={cn(
        "px-3.5 py-[11px] text-ink",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className,
      )}
      {...props}
    />
  );
}
