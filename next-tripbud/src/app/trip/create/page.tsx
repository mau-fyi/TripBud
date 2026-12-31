import type { Metadata } from "next";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { CreateTripForm } from "./_components/CreateTripForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New Trip | TripBud",
};

export default async function CreateTripPage() {
  const user = await requireServerSessionUser();

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[{ href: "/dashboard", label: "Back to Dashboard" }]}
      />

      <main className="mx-auto flex max-w-2xl flex-col items-center px-4">
        <h1 className="mt-[6vh] text-center text-5xl font-semibold text-[var(--third-color)] md:text-6xl">
          Add a New Trip
        </h1>

        <CreateTripForm />
      </main>
    </div>
  );
}
