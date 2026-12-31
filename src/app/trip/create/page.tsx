import type { Metadata } from "next";
import { listFriendsUseCase } from "@/application/use-cases";
import { PageHeader } from "@/app/_components/PageHeader";
import { requireServerSessionUser } from "@/app/_lib/session";
import { getNextRequestContainer } from "@/infrastructure/container";
import { CreateTripForm } from "./_components/CreateTripForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "New Trip | TripBud",
};

export default async function CreateTripPage() {
  const user = await requireServerSessionUser();
  const container = await getNextRequestContainer();
  const friends = await listFriendsUseCase(container, user);

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        username={user.username}
        links={[
          { href: "/friends", label: "Friends" },
          { href: "/dashboard", label: "Back to Dashboard" },
        ]}
      />

      <main className="mx-auto flex max-w-2xl flex-col items-center px-4">
        <h1 className="mt-[6vh] text-center text-5xl font-semibold text-[var(--third-color)] md:text-6xl">
          Add a New Trip
        </h1>

        <CreateTripForm initialFriends={friends} />
      </main>
    </div>
  );
}
