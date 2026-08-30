import {
  ArrowsDownUpIcon as ArrowUpDown,
  TrashIcon,
} from "@phosphor-icons/react";
import {
  type ColumnDef,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
} from "@tibiarise/ui";
import { useCookiesNext } from "cookies-next/client";
import { useAtom } from "jotai";
import moment from "moment";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { DateRange } from "react-day-picker";
import { DataTable } from "@/components/general/data-table";
import { cn } from "@/lib/utils";
import {
  type ProfitEntry,
  useDeleteProfitEntry,
  useProfitHistory,
} from "@/queries/profit-manager.queries";
import { profitHistoryStore } from "@/stores/profit-history.store";
import { convertMinutesToHoursAndMinutes } from "@/utils/format-number";

export const ProfitTable = ({ character }: { character: string }) => {
  const t = useTranslations("Dashboard.ProfitManagerPage");

  const { data: history, refetch: refetchHistory } =
    useProfitHistory(character);
  const locale = useCookiesNext().getCookie("NEXT_LOCALE") || "en-US";
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [sorting, setSorting] = useState<SortingState>([]);

  // Default to last 30 days
  const getLastMonth = () => {
    const now = new Date();
    const from = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 30,
    );
    return { from, to: now };
  };

  const getLastWeek = () => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
    return { from, to: now };
  };

  const getLastYear = () => {
    const now = new Date();
    const from = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    return { from, to: now };
  };

  const baseDate = getLastMonth();

  const [dateRange, setDateRange] = useState<DateRange | undefined>(baseDate);

  const [filteredTable, setFilteredTable] = useAtom(profitHistoryStore);

  useEffect(() => {
    setFilteredTable({
      history:
        history?.filter(
          (item) =>
            moment(item.huntDate).isSameOrAfter(dateRange?.from) &&
            moment(item.huntDate).isSameOrBefore(dateRange?.to),
        ) ?? [],
    });
  }, [dateRange, history, setFilteredTable]);

  const deleteEntryProfitMutation = useDeleteProfitEntry();
  const DeleteDialog = () => {
    const handleDelete = async () => {
      try {
        const response = await deleteEntryProfitMutation.mutateAsync(
          String(entryId),
        );
        if (response.success) {
          refetchHistory();
          setDeleteDialogOpen(false);
        }
      } catch {
        // Surfaced to the user via useDeleteProfitEntry's onError toast.
      }
    };

    return (
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="mb-4">
              {t("table.deleteModal.title")}
            </DialogTitle>
            <DialogDescription>
              {t("table.deleteModal.description")}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
            >
              {t("table.deleteModal.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              className="ml-2"
            >
              {t("table.deleteModal.confirm")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  };
  const columns: ColumnDef<ProfitEntry>[] = [
    {
      accessorKey: "huntName",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.name")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => row.original.huntName,
    },
    {
      accessorKey: "huntDate",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.date")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <span>{moment(row.original.huntDate).utc().format("DD/MM/YYYY")}</span>
      ),
    },
    {
      accessorKey: "huntDuration",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.duration")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) =>
        convertMinutesToHoursAndMinutes(row.original.huntDuration),
    },
    {
      accessorKey: "profit",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.grossProfit")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => Number(row.original.profit).toLocaleString(locale),
    },
    {
      accessorKey: "tibiaCoinValue",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.tibiaCoinValue")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) =>
        Number(row.original.tibiaCoinValue).toLocaleString(locale),
    },
    {
      accessorKey: "preyCardsUsed",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.preyCardValue")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) =>
        Number(row.original.preyCardsUsed).toLocaleString(locale),
    },
    {
      accessorKey: "boostsValue",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.boostValue")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) =>
        Number(row.original.boostsValue).toLocaleString(locale),
    },
    {
      accessorKey: "netProfit",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("table.headers.netProfit")}
            <ArrowUpDown className="ml-2 h-4 w-4" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <span
          className={cn(
            "font-medium font-mono",
            Number(row.original.netProfit) < 0
              ? "text-destructive"
              : "text-success",
          )}
        >
          {Number(row.original.netProfit).toLocaleString(locale)}
        </span>
      ),
    },
    {
      id: "actions",
      header: t("table.headers.actions"),
      cell: ({ row }) => (
        <Button
          variant="destructive"
          size="sm"
          onClick={() => {
            setEntryId(row.original.id);
            setDeleteDialogOpen(true);
          }}
        >
          <TrashIcon />
        </Button>
      ),
    },
  ];

  const table = useReactTable({
    data: filteredTable.history || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    onSortingChange: setSorting,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
    },
    initialState: {
      pagination: {
        pageSize: 15,
      },
      sorting: [{ id: "huntDate", desc: true }],
    },
  });

  const _resetDateFields = () => {
    const fields =
      document.querySelectorAll<HTMLInputElement>('input[type="date"]');
    fields.forEach((field) => {
      field.value = "";
    });
  };

  return (
    <div className="space-y-4">
      {/* Filters row */}
      <div className="flex flex-col md:flex-row items-end justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink">
            {t("labels.quickFilters")}
          </span>
          <div className="flex items-center gap-1.5">
            {[
              { label: t("buttons.lastWeek"), fn: getLastWeek },
              { label: t("buttons.lastMonth"), fn: getLastMonth },
              { label: t("buttons.lastYear"), fn: getLastYear },
            ].map(({ label, fn }) => (
              <button
                key={label}
                type="button"
                onClick={() => setDateRange(fn())}
                className="font-sans text-[12px] px-3.5 py-[6px] border border-border rounded-[var(--radius-sm)] text-ink bg-transparent hover:bg-muted/30 hover:text-foreground transition-colors cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {[
            {
              label: t("labels.startDateFilter"),
              value: dateRange?.from
                ? moment(dateRange.from).format("YYYY-MM-DD")
                : "",
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                setDateRange({
                  from: new Date(e.target.value),
                  to: dateRange?.to,
                }),
            },
            {
              label: t("labels.endDateFilter"),
              value: dateRange?.to
                ? moment(dateRange.to).format("YYYY-MM-DD")
                : "",
              onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                setDateRange({
                  from: dateRange?.from,
                  to: new Date(e.target.value),
                }),
            },
          ].map(({ label, value, onChange }) => (
            <div key={label} className="flex flex-col gap-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.07em] text-ink">
                {label}
              </span>
              <Input
                type="date"
                value={value}
                onChange={onChange}
                max={moment().format("YYYY-MM-DD")}
                className="h-9 text-[12px] font-mono bg-card border-border/70 rounded-[var(--radius-sm)] w-[150px]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setDateRange(baseDate)}
            className="font-sans text-[12px] h-9 px-3.5 border border-border rounded-[var(--radius-sm)] text-ink bg-transparent hover:text-foreground transition-colors cursor-pointer"
          >
            {t("buttons.resetFilter")}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="border border-border/60 rounded-[var(--radius-md)] overflow-hidden bg-card">
        <DataTable table={table} />
      </div>
      <DeleteDialog />
    </div>
  );
};
