"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  const simulateLogin = () => {
    sessionStorage.setItem("userName", "testuser");
    sessionStorage.setItem("userId", "12345");
    router.push("/dashboard");
  };

  const handleLogout = () => {
    sessionStorage.clear();
    alert("Successully logged out");
    router.push("/");
  };

  return (
    <div className="flex flex-col min-h-screen font-montserrat justify-center items-center">
      <h1 className="text-[var(--main-color)] text-5xl md:text-8xl lg:text-9xl mt-8 md:mt-4 text-center drop-shadow-[6px_6px_0px_var(--shadow-color)] mb-4">
        TripBud
      </h1>
      <h3 className="text-[var(--second-color)] text-base md:text-lg text-center">
        budget trip buddy
      </h3>
      <div className="flex flex-col items-center justify-center mt-4 max-w-sm mx-auto">
        <button
          onClick={simulateLogin}
          className="btn bg-[var(--third-color)] text-white rounded-xl px-4 py-2 mb-4 w-full h-[5vh] text-center"
        >
          Simulate Login & Go to Dashboard
        </button>

        <Link
          href="/login"
          className="btn bg-[var(--third-color)] text-white rounded-xl px-4 py-2 mb-4 w-full h-[5vh] text-center"
        >
          Log In Page
        </Link>
        <Link
          href="/signup"
          className="btn bg-[var(--third-color)] text-white rounded-xl px-4 py-2 mb-4 w-full h-[5vh] text-center"
        >
          Sign Up Page
        </Link>

        <button
          className="btn bg-[var(--third-color)] text-white rounded-xl px-4 py-2 mb-4 w-full h-[5vh] text-center"
          onClick={handleLogout}
        >
          Log out
        </button>
      </div>
      <div className="absolute bottom-0 w-full text-center text-xs font-montserrat">
        <p>© 2025 Luceium</p>
      </div>
    </div>
  );
}
