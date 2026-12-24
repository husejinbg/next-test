"use client";

import Link from "next/link";
import { useRealtime } from "@/components/realtime-provider";
import { stockLevel, StockStatus } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";

export function Dashboard() {
  const { data, activity } = useRealtime();
  const needsReorder = data.items.filter((item) => stockLevel(item) !== "In stock");
  const openOrders = data.orders.filter((o) => o.status === "pending" || o.status === "processing");
  const stats = [
    ["Stock value", formatMoney(data.items.reduce((sum, i) => sum + i.quantity * i.price, 0)), "/inventory"],
    ["Items to reorder", formatNumber(needsReorder.length), "/inventory"],
    ["Open orders", formatNumber(openOrders.length), "/orders"],
    ["Customers", formatNumber(data.customers.length), "/customers"],
  ];
  return (
    <div className="grid gap-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([label, value, href]) => (
          <Link key={label} href={href} className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardHeader><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">{value}</CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Reorder soon</CardTitle></CardHeader>
          <CardContent>
            {needsReorder.length === 0 && <p className="text-sm text-muted-foreground">Every item is above its reorder level.</p>}
            <ul className="divide-y text-sm">
              {needsReorder.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-2">
                  <span className="flex-1">{item.name}</span>
                  <span className="text-muted-foreground tabular-nums">{item.quantity} left, reorder at {item.reorderLevel}</span>
                  <StockStatus item={item} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent>
            {activity.length === 0 && <p className="text-sm text-muted-foreground">Changes will show up here as they happen.</p>}
            <ul className="divide-y text-sm">
              {activity.slice(0, 10).map((event) => (
                <li key={event.seq} className="flex justify-between gap-3 py-2">
                  <span>{event.actor} {event.action} {event.row.id}{"name" in event.row && ` (${event.row.name})`}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{formatDate(event.at)} UTC</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
