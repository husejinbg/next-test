import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { list } from "@/lib/store";
import type { Order } from "@/lib/schema";
import { OrderDetail } from "./order-detail";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: `Order ${id}` };
}

export default async function OrderPage({ params }: Props) {
  const { id } = await params;
  const order = (list("orders") as Order[]).find((o) => o.id === id);
  if (!order) notFound();
  return (
    <div className="grid max-w-2xl gap-4">
      <Link href="/orders" className="text-sm underline underline-offset-4">Back to orders</Link>
      <OrderDetail initial={order} />
    </div>
  );
}
