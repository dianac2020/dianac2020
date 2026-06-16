import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";
import { BottomNav } from "@/components/dashboard/bottom-nav";
import { SessionTimeout } from "@/components/auth/session-timeout";
import { getCurrentUser } from "@/app/auth-actions";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex h-[100dvh] bg-background overflow-hidden relative">
      <SessionTimeout />
      <div className="hidden lg:block z-50">
        <Sidebar />
      </div>
      <div className="flex flex-1 flex-col w-full min-w-0">
        <Topbar sidebarComponent={<Sidebar isMobile />} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-6 pb-24 lg:pb-6">
          <div className="mx-auto max-w-7xl w-full">
            {children}
          </div>
        </main>
      </div>
      <BottomNav userRole={user.role} sidebarComponent={<Sidebar isMobile />} />
    </div>
  );
}
