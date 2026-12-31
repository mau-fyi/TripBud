import type { Metadata } from "next";
import { AuthUsernameForm } from "@/app/_components/AuthUsernameForm";

export const metadata: Metadata = {
  title: "Log In! | TripBud",
};

export default function LoginPage() {
  return <AuthUsernameForm mode="login" />;
}
