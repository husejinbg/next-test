import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { RealtimeProvider } from "@/components/realtime-provider";
import { getSession } from "@/lib/session";
import { snapshot } from "@/lib/store";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <RealtimeProvider initial={snapshot()} isAdmin={session.role === "admin"}>
      <AppHeader username={session.username} role={session.role} />
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </RealtimeProvider>
  );
}
