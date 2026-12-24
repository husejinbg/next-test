"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Data, Resource } from "@/lib/schema";
import { DataGrid } from "./data-grid";
import { mutate, recordPath, useRealtime } from "./realtime-provider";
import { RecordDialog, type Field } from "./record-dialog";

/** A titled grid with create, edit and delete for one resource. */
export function ResourcePage<R extends Resource>({
  resource,
  title,
  singular,
  columns,
  fields,
}: {
  resource: R;
  title: string;
  singular: string;
  columns: ColumnDef<Data[R][number]>[];
  fields: Field[];
}) {
  type T = Data[R][number];
  const { data, flash, canEdit } = useRealtime();
  const [editing, setEditing] = useState<T | "new" | null>(null);

  const allColumns = useMemo<ColumnDef<T>[]>(() => {
    async function remove(row: T) {
      if (!window.confirm(`Delete ${row.id}?`)) return;
      try {
        await mutate("DELETE", recordPath(resource, row.id));
        toast.success(`${row.id} deleted`);
      } catch (error) {
        toast.error((error as Error).message);
      }
    }
    if (!canEdit) return columns;
    return [
      ...columns,
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={`Edit ${row.id}`} onClick={() => setEditing(row.original)}>
              <Pencil />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.id}`} onClick={() => remove(row.original)}>
              <Trash2 />
            </Button>
          </div>
        ),
      },
    ];
  }, [columns, canEdit, resource]);

  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <DataGrid
        rows={data[resource] as T[]}
        columns={allColumns}
        flash={flash}
        singular={singular}
        actions={canEdit && <Button onClick={() => setEditing("new")}><Plus />New {singular}</Button>}
      />
      {editing && (
        <RecordDialog
          resource={resource}
          title={editing === "new" ? `New ${singular}` : `Edit ${editing.id}`}
          fields={fields}
          row={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
