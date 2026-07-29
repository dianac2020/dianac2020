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
    <div className="relative flex h-screen overflow-hidden bg-background">
      <SessionTimeout />
      <div className="hidden shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        <Sidebar />
      </div>
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar sidebarComponent={<Sidebar isMobile />} userRole={user.role} />
        <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4 pb-24 lg:p-6 lg:pb-6">
          <div className="mx-auto w-full max-w-[95%]">
            {children}
          </div>
        </main>
      </div>
      <BottomNav
        userRole={user.role}
        userCanCreateAdvisors={user.canCreateAdvisors === true}
        sidebarComponent={<Sidebar isMobile />}
      />
    </div>
  );
}
