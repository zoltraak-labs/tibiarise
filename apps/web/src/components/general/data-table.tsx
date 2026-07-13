import { flexRender, type Table as ReactTable } from "@tanstack/react-table";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

interface DataTableProps {
  table: ReactTable<any>;
}

export const DataTable = ({ table }: DataTableProps) => {
  const dtTranslations = useTranslations("DataTable");
  return (
    <>
      <div className="bg-paper-2 border border-border rounded-md overflow-x-auto mt-8">
        <Table className="mt-0 min-w-[640px]">
          <TableHeader className="bg-paper-2 border-b border-border font-mono text-[10px] uppercase text-ink-3">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow
                key={headerGroup.id}
                className="border-b border-border hover:bg-transparent"
              >
                {headerGroup.headers.map((header) => {
                  return (
                    <TableHead
                      key={header.id}
                      className="p-4 text-left font-mono text-[10px] uppercase text-ink-3 h-auto"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row, idx) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={cn(
                    idx % 2 === 0 ? "bg-paper-2" : "bg-paper-3",
                    "border-b border-border hover:bg-paper-3/40",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="p-4 text-ink">
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={table.getAllColumns().length}
                  className="h-24 text-center text-ink-3"
                >
                  {dtTranslations("noData")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-end space-x-2 py-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          {dtTranslations("pagination.previous")}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
        >
          {dtTranslations("pagination.next")}
        </Button>
      </div>
    </>
  );
};
