"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { Field } from "@/components/record-dialog";
import { ResourcePage } from "@/components/resource-page";
import type { Supplier } from "@/lib/schema";

const columns: ColumnDef<Supplier>[] = [
  { accessorKey: "name", header: "Supplier" },
  { accessorKey: "contact", header: "Contact" },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "phone", header: "Phone" },
  { accessorKey: "leadTimeDays", header: "Lead time (days)" },
];

const fields: Field[] = [
  { name: "name", label: "Supplier" },
  { name: "contact", label: "Contact" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone" },
  { name: "leadTimeDays", label: "Lead time (days)", type: "number", min: 0 },
];

export function SuppliersGrid() {
  return <ResourcePage resource="suppliers" title="Suppliers" singular="supplier" columns={columns} fields={fields} />;
}
