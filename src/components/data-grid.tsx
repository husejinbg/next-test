"use client";

import { useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const SORT_ICON = { asc: ArrowUp, desc: ArrowDown, none: ChevronsUpDown };
const ARIA_SORT = { asc: "ascending", desc: "descending", none: "none" } as const;

export function DataGrid<T extends { id: string }>({
  rows,
  columns,
  flash,
  singular,
  actions,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  /** Row id to change number, for rows changed in the last moments. */
  flash: Record<string, number>;
  /** What one row is called, such as "order". */
  singular: string;
  actions?: React.ReactNode;
}) {
  const label = `${singular}s`;
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getColumnCanGlobalFilter: (column) => !!column.accessorFn,
    globalFilterFn: "includesString",
    // Keep the current page and filter when a live update replaces the data.
    autoResetPageIndex: false,
    initialState: { pagination: { pageSize: 10, pageIndex: 0 } },
  });

  // Live deletes can empty the last page; fall back to the last page that exists.
  const { pageIndex } = table.getState().pagination;
  const pageCount = Math.max(table.getPageCount(), 1);
  if (pageIndex >= pageCount) table.setPageIndex(pageCount - 1);

  const total = table.getFilteredRowModel().rows.length;
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Input
          type="search"
          aria-label={`Search ${label}`}
          placeholder={`Search ${label}…`}
          className="max-w-xs"
          value={globalFilter}
          onChange={(e) => {
            setGlobalFilter(e.target.value);
            table.setPageIndex(0);
          }}
        />
        <div className="flex gap-2">{actions}</div>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table aria-label={label}>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map(({ id, column, getContext }) => {
                  const content = flexRender(column.columnDef.header, getContext());
                  const direction = column.getIsSorted() || "none";
                  const Icon = SORT_ICON[direction];
                  return (
                    <TableHead key={id} aria-sort={column.getCanSort() ? ARIA_SORT[direction] : undefined}>
                      {column.getCanSort() ? (
                        <Button variant="ghost" size="sm" className="-ml-2.5" onClick={column.getToggleSortingHandler()}>
                          {content}
                          <Icon className="text-muted-foreground" />
                        </Button>
                      ) : (
                        content
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => {
              const change = flash[row.id];
              return (
                <TableRow key={row.id} data-id={row.id} className={change ? `row-flash-${change % 2}` : undefined}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="tabular-nums">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
            {total === 0 && (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {globalFilter ? `No ${label} match “${globalFilter}”.` : `No ${label} yet.`}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} {total === 1 ? singular : label}</span>
        <div className="flex items-center gap-2">
          <span>Page {Math.min(pageIndex + 1, pageCount)} of {pageCount}</span>
          <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      </div>
    </div>
  );
}
