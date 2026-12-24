"use client";

import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { useRealtime } from "@/components/realtime-provider";
import { ResourcePage } from "@/components/resource-page";
import { stockLevel, StockStatus } from "@/components/status-badge";
import { formatMoney, formatNumber } from "@/lib/format";
import type { Item } from "@/lib/schema";

export function InventoryGrid() {
  const { suppliers } = useRealtime().data;

  const columns = useMemo<ColumnDef<Item>[]>(() => {
    const names = new Map(suppliers.map((s) => [s.id, s.name]));
    return [
      { accessorKey: "sku", header: "SKU" },
      { accessorKey: "name", header: "Item" },
      { accessorKey: "category", header: "Category" },
      { accessorKey: "quantity", header: "Quantity", cell: ({ row }) => formatNumber(row.original.quantity) },
      { accessorKey: "reorderLevel", header: "Reorder at" },
      { id: "level", header: "Status", accessorFn: stockLevel, cell: ({ row }) => <StockStatus item={row.original} /> },
      { accessorKey: "price", header: "Price", cell: ({ row }) => formatMoney(row.original.price) },
      { id: "supplier", header: "Supplier", accessorFn: (item) => names.get(item.supplierId) ?? item.supplierId },
    ];
  }, [suppliers]);

  return (
    <ResourcePage
      resource="items"
      title="Inventory"
      singular="item"
      columns={columns}
      fields={[
        { name: "sku", label: "SKU" },
        { name: "name", label: "Name" },
        { name: "category", label: "Category" },
        { name: "supplierId", label: "Supplier", options: suppliers.map((s) => ({ value: s.id, label: s.name })) },
        { name: "quantity", label: "Quantity", type: "number", min: 0 },
        { name: "reorderLevel", label: "Reorder at", type: "number", min: 0 },
        { name: "price", label: "Price (USD)", type: "number", min: 0, step: "0.01" },
      ]}
    />
  );
}
