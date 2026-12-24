"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Resource, Row } from "@/lib/schema";
import { mutate, recordPath } from "./realtime-provider";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "email" | "number";
  min?: number;
  step?: string;
  options?: { value: string; label: string }[];
};

/** Create form when `row` is missing, edit form otherwise. Mount it to open it. */
export function RecordDialog({
  resource,
  title,
  fields,
  row,
  onClose,
}: {
  resource: Resource;
  title: string;
  fields: Field[];
  row?: Row;
  onClose: () => void;
}) {
  // Keep the values the form opened with: only fields the user changed are sent,
  // so a live update made meanwhile (such as stock moving) is not overwritten.
  const [initial] = useState(() => row as Record<string, unknown> | undefined);
  const [saving, setSaving] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values: Record<string, unknown> = {};
    for (const { name, type } of fields) {
      const value = type === "number" ? Number(form.get(name)) : String(form.get(name)).trim();
      if (value !== initial?.[name]) values[name] = value;
    }
    if (row && Object.keys(values).length === 0) return onClose();

    setSaving(true);
    try {
      if (row) await mutate("PATCH", recordPath(resource, row.id), values);
      else await mutate("POST", resource, values);
      toast.success(row ? `${row.id} saved` : "Created");
      onClose();
    } catch (error) {
      toast.error((error as Error).message);
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Everyone who is signed in sees the change right away.</DialogDescription>
        </DialogHeader>
        <form id="record-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          {fields.map(({ name, label, type = "text", options, ...input }) => {
            const defaultValue = initial?.[name] as string | number | undefined;
            return (
              <div key={name} className="grid gap-2">
                <Label htmlFor={name}>{label}</Label>
                {options ? (
                  <select
                    id={name}
                    name={name}
                    required
                    defaultValue={defaultValue}
                    className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {options.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                ) : (
                  <Input id={name} name={name} type={type} required defaultValue={defaultValue} {...input} />
                )}
              </div>
            );
          })}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="record-form" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
