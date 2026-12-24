"use client";

import { useRealtime } from "@/components/realtime-provider";
import { OrderStatus } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatMoney } from "@/lib/format";
import type { Order } from "@/lib/schema";

export function OrderDetail({ initial }: { initial: Order }) {
  const { data } = useRealtime();
  const live = data.orders.find((o) => o.id === initial.id);
  const order = live ?? initial;
  const customer = data.customers.find((c) => c.id === order.customerId);
  const item = data.items.find((i) => i.id === order.itemId);
  const rows: [string, React.ReactNode][] = [
    ["Status", live ? <OrderStatus key="status" status={order.status} /> : "Deleted"],
    ["Customer", customer ? `${customer.company} (${customer.name})` : order.customerId],
    ["Item", item?.name ?? order.itemId],
    ["Quantity", order.quantity],
    ["Unit price", formatMoney(order.unitPrice)],
    ["Total", formatMoney(order.quantity * order.unitPrice)],
    ["Created", `${formatDate(order.createdAt)} UTC`],
    ["Updated", `${formatDate(order.updatedAt)} UTC`],
  ];
  return (
    <Card>
      <CardHeader><CardTitle><h1>Order {order.id}</h1></CardTitle></CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[8rem_1fr] gap-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
