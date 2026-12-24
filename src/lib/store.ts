import { EventEmitter } from "node:events";
import {
  schemas,
  type ChangeEvent,
  type Data,
  type Item,
  type Order,
  type Resource,
  type Row,
  type Snapshot,
} from "./schema";
import { seed } from "./seed";

// In-memory database.
//
// This module is loaded twice in one process: by server.ts (through tsx) and by
// the Next.js route handlers (through the Next bundle). State therefore lives on
// globalThis so both copies share it. If Next ever ran handlers in a different
// process, live updates would stop working.
type State = { data: Data; activity: ChangeEvent[]; seq: number; nextId: number; events: EventEmitter };

const globalStore = globalThis as typeof globalThis & { __inventory?: State };

const state: State = (globalStore.__inventory ??= {
  data: seed(),
  activity: [],
  seq: 0,
  nextId: 1000,
  events: new EventEmitter(),
});

export class StoreError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const ID_PREFIX: Record<Resource, string> = {
  items: "ITM",
  orders: "ORD",
  customers: "CUS",
  suppliers: "SUP",
};

export function onChange(listener: (event: ChangeEvent) => void) {
  state.events.on("change", listener);
}

export const snapshot = (): Snapshot => ({ data: state.data, activity: state.activity });

export const list = (resource: Resource): Row[] => state.data[resource];

export function get<R extends Resource>(resource: R, id: string): Data[R][number] {
  const row = (state.data[resource] as Row[]).find((r) => r.id === id);
  if (!row) throw new StoreError(404, `${id} was not found`);
  return row as Data[R][number];
}

function commit(action: ChangeEvent["action"], resource: Resource, row: Row, actor: string) {
  const rows = state.data[resource] as Row[];
  const index = rows.findIndex((r) => r.id === row.id);
  if (action === "created") rows.push(row);
  else if (action === "updated") rows[index] = row;
  else rows.splice(index, 1);

  const event: ChangeEvent = { seq: ++state.seq, action, resource, row, actor, at: new Date().toISOString() };
  state.activity = [event, ...state.activity].slice(0, 30);
  state.events.emit("change", event);
}

function checkReferences(resource: Resource, row: Row) {
  const need = (target: Resource, id: string) => {
    if (!state.data[target].some((r) => r.id === id)) throw new StoreError(400, `Unknown reference ${id}`);
  };
  if (resource === "items") {
    const item = row as Item;
    need("suppliers", item.supplierId);
    if (state.data.items.some((i) => i.sku === item.sku && i.id !== item.id)) {
      throw new StoreError(409, `SKU ${item.sku} already exists`);
    }
  }
  if (resource === "orders") {
    need("customers", (row as Order).customerId);
    need("items", (row as Order).itemId);
  }
}

/** Move stock from what `before` reserved to what `after` reserves. */
function moveStock(before: Order | null, after: Order | null, actor: string) {
  const delta = new Map<string, number>();
  const add = (order: Order | null, sign: number) => {
    if (order && order.status !== "cancelled") {
      delta.set(order.itemId, (delta.get(order.itemId) ?? 0) + sign * order.quantity);
    }
  };
  add(before, 1);
  add(after, -1);

  const changes = [...delta].filter(([, d]) => d !== 0);
  for (const [id, d] of changes) {
    const item = get("items", id);
    if (item.quantity + d < 0) throw new StoreError(409, `Only ${item.quantity} of ${item.name} in stock`);
  }
  for (const [id, d] of changes) {
    const item = get("items", id);
    commit("updated", "items", { ...item, quantity: item.quantity + d, updatedAt: new Date().toISOString() }, actor);
  }
}

export function create(resource: Resource, input: unknown, actor: string): Row {
  const now = new Date().toISOString();
  const values = schemas[resource].parse(input);
  const row = { ...values, id: `${ID_PREFIX[resource]}-${state.nextId}`, updatedAt: now } as Row;
  checkReferences(resource, row);
  if (resource === "orders") {
    const order = row as Order;
    order.createdAt = now;
    order.unitPrice = get("items", order.itemId).price;
    moveStock(null, order, actor);
  }
  state.nextId++;
  commit("created", resource, row, actor);
  return row;
}

export function update(resource: Resource, id: string, input: unknown, actor: string): Row {
  const before = get(resource, id);
  const values = schemas[resource].partial().parse(input);
  const row = { ...before, ...values, updatedAt: new Date().toISOString() } as Row;
  checkReferences(resource, row);
  if (resource === "orders") {
    const order = row as Order;
    if (order.itemId !== (before as Order).itemId) order.unitPrice = get("items", order.itemId).price;
    moveStock(before as Order, order, actor);
  }
  commit("updated", resource, row, actor);
  return row;
}

export function remove(resource: Resource, id: string, actor: string) {
  const row = get(resource, id);
  const { items, orders } = state.data;
  const inUse =
    (resource === "suppliers" && items.some((i) => i.supplierId === id)) ||
    (resource === "customers" && orders.some((o) => o.customerId === id)) ||
    (resource === "items" && orders.some((o) => o.itemId === id));
  if (inUse) throw new StoreError(409, `${id} is still used by other records`);

  // Goods that already left the warehouse do not come back when the record goes.
  if (resource === "orders" && ["pending", "processing"].includes((row as Order).status)) {
    moveStock(row as Order, null, actor);
  }
  commit("deleted", resource, row, actor);
}

/** Make one random, valid change so live updates are visible with a single browser. */
export function simulate() {
  const pick = <T,>(rows: T[]) => rows[Math.floor(Math.random() * rows.length)];
  const actor = "simulator";
  const { items, orders, customers } = state.data;
  const inStock = items.filter((i) => i.quantity >= 5);
  const open = orders.filter((o) => ["pending", "processing", "shipped"].includes(o.status));
  const next = { pending: "processing", processing: "shipped", shipped: "delivered" } as const;
  const roll = Math.random();

  if (roll < 0.35 && inStock.length && customers.length) {
    const quantity = 1 + Math.floor(Math.random() * 5);
    create("orders", { customerId: pick(customers).id, itemId: pick(inStock).id, quantity, status: "pending" }, actor);
  } else if (roll < 0.65 && open.length) {
    const order = pick(open);
    update("orders", order.id, { status: next[order.status as keyof typeof next] }, actor);
  } else if (items.length) {
    const item = pick(items);
    update("items", item.id, { quantity: item.quantity + 5 + Math.floor(Math.random() * 40) }, actor);
  }
}
