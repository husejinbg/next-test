import type { Metadata } from "next";
import { SuppliersGrid } from "./grid";

export const metadata: Metadata = { title: "Suppliers" };

export default function SuppliersPage() {
  return <SuppliersGrid />;
}
