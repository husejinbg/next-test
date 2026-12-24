import type { Metadata } from "next";
import { OrdersGrid } from "./grid";

export const metadata: Metadata = { title: "Orders" };

export default function OrdersPage() {
  return <OrdersGrid />;
}
