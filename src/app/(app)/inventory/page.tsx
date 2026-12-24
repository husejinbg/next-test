import type { Metadata } from "next";
import { InventoryGrid } from "./grid";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return <InventoryGrid />;
}
