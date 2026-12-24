import type { Data } from "./schema";

const at = "2026-01-05T09:00:00.000Z";
const id = (prefix: string, i: number) => `${prefix}-${String(i + 1).padStart(3, "0")}`;

const suppliers = [
  ["Northwind Components", "Ana Ruiz", 7],
  ["Baltic Hardware", "Jonas Petrauskas", 14],
  ["Pacific Office Supply", "Mei Tanaka", 5],
  ["Alpine Tools", "Lukas Gruber", 10],
] as const;

const customers = [
  ["Priya Shah", "Shah Interiors", "Leeds"],
  ["Tom Becker", "Becker Bau", "Hamburg"],
  ["Lucia Romano", "Studio Romano", "Turin"],
  ["Omar Haddad", "Haddad Logistics", "Lyon"],
  ["Grace Kim", "Kim Robotics", "Busan"],
  ["Erik Nilsson", "Nilsson Marine", "Gothenburg"],
] as const;

const items = [
  ["Wireless Mouse", "Electronics", 140, 30, 24.99, 0],
  ["Mechanical Keyboard", "Electronics", 62, 20, 89, 0],
  ["USB-C Dock", "Electronics", 12, 15, 149.5, 0],
  ["27in Monitor", "Electronics", 34, 10, 279, 0],
  ["Webcam 1080p", "Electronics", 8, 12, 59, 0],
  ["Hex Bolt M8 (100)", "Hardware", 420, 100, 12.4, 1],
  ["Steel Bracket", "Hardware", 310, 80, 3.75, 1],
  ["Cable Tray 2m", "Hardware", 45, 25, 18.2, 1],
  ["Office Chair", "Furniture", 26, 8, 199, 2],
  ["Standing Desk", "Furniture", 6, 6, 449, 2],
  ["Filing Cabinet", "Furniture", 17, 5, 129, 2],
  ["A4 Paper (box)", "Stationery", 230, 60, 21.5, 2],
  ["Whiteboard Markers", "Stationery", 95, 40, 7.99, 2],
  ["Cordless Drill", "Tools", 38, 10, 119, 3],
  ["Torque Wrench", "Tools", 14, 6, 84, 3],
  ["Laser Level", "Tools", 9, 10, 139, 3],
] as const;

const orders = [
  [0, 8, 4, "delivered"],
  [1, 5, 20, "shipped"],
  [2, 9, 2, "processing"],
  [3, 7, 10, "pending"],
  [4, 0, 25, "pending"],
  [5, 14, 3, "shipped"],
  [0, 11, 12, "delivered"],
  [4, 3, 5, "processing"],
  [1, 13, 6, "cancelled"],
  [2, 12, 15, "pending"],
] as const;

const email = (name: string, domain: string) =>
  `${name.split(" ")[0].toLowerCase()}@${domain.toLowerCase().replace(/[^a-z]/g, "")}.example`;

export const seed = (): Data => ({
  suppliers: suppliers.map(([name, contact, leadTimeDays], i) => ({
    id: id("SUP", i), name, contact, leadTimeDays,
    email: email(contact, name), phone: `+44 20 5550 01${10 + i}`, updatedAt: at,
  })),
  customers: customers.map(([name, company, city], i) => ({
    id: id("CUS", i), name, company, city,
    email: email(name, company), phone: `+44 20 5550 02${10 + i}`, updatedAt: at,
  })),
  items: items.map(([name, category, quantity, reorderLevel, price, supplier], i) => ({
    id: id("ITM", i), sku: `${category.slice(0, 3).toUpperCase()}-${100 + i}`,
    name, category, quantity, reorderLevel, price, supplierId: id("SUP", supplier), updatedAt: at,
  })),
  orders: orders.map(([customer, item, quantity, status], i) => ({
    id: id("ORD", i), customerId: id("CUS", customer), itemId: id("ITM", item), quantity, status,
    unitPrice: items[item][4], createdAt: at, updatedAt: at,
  })),
});
