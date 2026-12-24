"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { Field } from "@/components/record-dialog";
import { ResourcePage } from "@/components/resource-page";
import type { Customer } from "@/lib/schema";

const columns: ColumnDef<Customer>[] = [
  { accessorKey: "company", header: "Company" },
  { accessorKey: "name", header: "Contact" },
  { accessorKey: "email", header: "Email" },
  { accessorKey: "phone", header: "Phone" },
  { accessorKey: "city", header: "City" },
];

const fields: Field[] = [
  { name: "company", label: "Company" },
  { name: "name", label: "Contact" },
  { name: "email", label: "Email", type: "email" },
  { name: "phone", label: "Phone" },
  { name: "city", label: "City" },
];

export function CustomersGrid() {
  return <ResourcePage resource="customers" title="Customers" singular="customer" columns={columns} fields={fields} />;
}
