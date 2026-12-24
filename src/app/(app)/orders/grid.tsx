"use client";

import { useMemo } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { useRealtime } from "@/components/realtime-provider";
import { ResourcePage } from "@/components/resource-page";
import { OrderStatus } from "@/components/status-badge";
import { formatDate, formatMoney } from "@/lib/format";
import { ORDER_STATUSES, type Order } from "@/lib/schema";

export function OrdersGrid() {
  const { customers, items } = useRealtime().data;

  const columns = useMemo<ColumnDef<Order>[]>(() => {
    const customerNames = new Map(customers.map((c) => [c.id, c.company]));
    const itemNames = new Map(items.map((i) => [i.id, i.name]));
    return [
      {
        accessorKey: "id",
        header: "Order",
        cell: ({ row }) => (
          <Link href={`/orders/${row.id}`} className="font-medium underline underline-offset-4">{row.id}</Link>
        ),
      },
      { id: "customer", header: "Customer", accessorFn: (o) => customerNames.get(o.customerId) ?? o.customerId },
      { id: "item", header: "Item", accessorFn: (o) => itemNames.get(o.itemId) ?? o.itemId },
      { accessorKey: "quantity", header: "Quantity" },
      {
        id: "total",
        header: "Total",
        accessorFn: (o) => o.quantity * o.unitPrice,
        cell: ({ getValue }) => formatMoney(getValue<number>()),
      },
      { accessorKey: "status", header: "Status", cell: ({ row }) => <OrderStatus status={row.original.status} /> },
      { accessorKey: "createdAt", header: "Created (UTC)", cell: ({ row }) => formatDate(row.original.createdAt) },
    ];
  }, [customers, items]);

  return (
    <ResourcePage
      resource="orders"
      title="Orders"
      singular="order"
      columns={columns}
      fields={[
        { name: "customerId", label: "Customer", options: customers.map((c) => ({ value: c.id, label: c.company })) },
        { name: "itemId", label: "Item", options: items.map((i) => ({ value: i.id, label: `${i.name} (${i.quantity} in stock)` })) },
        { name: "quantity", label: "Quantity", type: "number", min: 1 },
        { name: "status", label: "Status", options: ORDER_STATUSES.map((s) => ({ value: s, label: s })) },
      ]}
    />
  );
}
