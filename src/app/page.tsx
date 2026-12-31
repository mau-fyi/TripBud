import Link from "next/link";
import { LogoutButton } from "@/app/_components/LogoutButton";
import { getServerSessionUser } from "@/app/_lib/session";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getServerSessionUser();

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 pb-12">
      <h1 className="tb-home-title text-center text-6xl font-bold md:text-8xl lg:text-9xl">
        TripBud
      </h1>
      <h2 className="mt-3 text-center text-base font-medium text-[var(--second-color)] md:text-xl">
        budget trip buddy
      </h2>

      <div
        id="enter-btn-div"
        className="mt-8 flex w-full max-w-xs flex-col items-center gap-3"
      >
        {user ? (
          <>
            <p className="text-base font-medium text-[var(--second-color)]">
              Hi {user.username}!
            </p>
            <Link
              href="/dashboard"
              className="tb-btn-primary w-full rounded-[20px] py-3 text-center text-base font-medium"
            >
              Dashboard
            </Link>
            <LogoutButton className="tb-btn-primary w-full rounded-[20px] py-3 text-center text-base font-medium" />
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="tb-btn-primary w-full rounded-[20px] py-3 text-center text-base font-medium"
            >
              Log In
            </Link>
            <Link
              href="/signup"
              className="tb-btn-primary w-full rounded-[20px] py-3 text-center text-base font-medium"
            >
              Sign Up
            </Link>
          </>
        )}
      </div>

      <footer className="absolute bottom-3 w-full text-center text-xs text-[var(--second-color)]">
        <p>© TripBud</p>
      </footer>
    </div>
  );
}
