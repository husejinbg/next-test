import { z } from "zod";

// Shared by the custom server, route handlers and the browser: keep it free of
// Node-only imports.

const text = z.string().trim().min(1, "Required").max(120);
const count = z.number().int().min(0).max(1_000_000);

export const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;

export const schemas = {
  items: z.object({
    sku: text,
    name: text,
    category: text,
    quantity: count,
    reorderLevel: count,
    price: z.number().min(0).max(1_000_000),
    supplierId: text,
  }),
  orders: z.object({
    customerId: text,
    itemId: text,
    quantity: count.min(1),
    status: z.enum(ORDER_STATUSES),
  }),
  customers: z.object({
    name: text,
    company: text,
    email: z.email(),
    phone: text,
    city: text,
  }),
  suppliers: z.object({
    name: text,
    contact: text,
    email: z.email(),
    phone: text,
    leadTimeDays: count,
  }),
};

export type Resource = keyof typeof schemas;
export const RESOURCES = Object.keys(schemas) as Resource[];
export const isResource = (value: string): value is Resource =>
  (RESOURCES as string[]).includes(value);

type Base = { id: string; updatedAt: string };
export type Item = Base & z.infer<typeof schemas.items>;
export type Order = Base & z.infer<typeof schemas.orders> & { unitPrice: number; createdAt: string };
export type Customer = Base & z.infer<typeof schemas.customers>;
export type Supplier = Base & z.infer<typeof schemas.suppliers>;

export type Tables = { items: Item; orders: Order; customers: Customer; suppliers: Supplier };
export type Row = Tables[Resource];
export type Data = { [R in Resource]: Tables[R][] };

export type ChangeEvent = {
  seq: number;
  action: "created" | "updated" | "deleted";
  resource: Resource;
  /** The new row, or the last known row for a delete. */
  row: Row;
  actor: string;
  at: string;
};

export type Snapshot = { data: Data; activity: ChangeEvent[] };

export type ServerMessage =
  | ({ type: "snapshot" } & Snapshot)
  | { type: "change"; event: ChangeEvent };
