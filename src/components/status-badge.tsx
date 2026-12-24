import { Badge } from "@/components/ui/badge";
import type { Item, Order } from "@/lib/schema";

const ORDER_STYLE: Record<Order["status"], string> = {
  pending: "bg-amber-100 text-amber-900",
  processing: "bg-blue-100 text-blue-900",
  shipped: "bg-violet-100 text-violet-900",
  delivered: "bg-green-100 text-green-900",
  cancelled: "bg-neutral-200 text-neutral-700",
};

export const OrderStatus = ({ status }: { status: Order["status"] }) => (
  <Badge className={`capitalize ${ORDER_STYLE[status]}`}>{status}</Badge>
);

export const stockLevel = ({ quantity, reorderLevel }: Item) =>
  quantity === 0 ? "Out of stock" : quantity <= reorderLevel ? "Low" : "In stock";

const STOCK_STYLE = {
  "Out of stock": "bg-red-100 text-red-900",
  Low: "bg-amber-100 text-amber-900",
  "In stock": "bg-green-100 text-green-900",
};

export function StockStatus({ item }: { item: Item }) {
  const level = stockLevel(item);
  return <Badge className={STOCK_STYLE[level]}>{level}</Badge>;
}
