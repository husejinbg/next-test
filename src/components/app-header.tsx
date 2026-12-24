"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { logout } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mutate, useRealtime } from "./realtime-provider";

const LINKS = [
  ["/", "Dashboard"],
  ["/inventory", "Inventory"],
  ["/orders", "Orders"],
  ["/customers", "Customers"],
  ["/suppliers", "Suppliers"],
];

const STATUS = {
  connecting: ["bg-neutral-400", "Connecting"],
  open: ["bg-green-500", "Live"],
  reconnecting: ["bg-amber-500", "Reconnecting"],
};

export function AppHeader({ username, role }: { username: string; role: string }) {
  const pathname = usePathname();
  const { status, canEdit } = useRealtime();
  const [dot, statusLabel] = STATUS[status];
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <span className="font-semibold">Stockroom</span>
        <nav className="flex flex-wrap gap-1">
          {LINKS.map(([href, label]) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-2.5 py-1 text-sm text-muted-foreground hover:text-foreground",
                  active && "bg-muted font-medium text-foreground",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span role="status" className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", dot)} />
            {statusLabel}
          </span>
          {canEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => mutate("POST", "simulate").catch((e: Error) => toast.error(e.message))}
            >
              Simulate change
            </Button>
          )}
          <span className="text-muted-foreground">{username} ({role})</span>
          <form action={logout}>
            <Button type="submit" variant="ghost" size="sm">Sign out</Button>
          </form>
        </div>
      </div>
    </header>
  );
}
