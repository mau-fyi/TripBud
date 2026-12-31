import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireServerSessionUser();
  return (
    <main>
      <PageHeader
        username={user.username}
        links={[{ href: "/trip/create", label: "Create a Trip" }]}
        showLogout
      />
      <div className="my-6 flex flex-col items-center">
        <h1 className="text-4xl font-semibold text-[var(--third-color)]">
          Dashboard
        </h1>
      </div>
    </main>
  );
}
