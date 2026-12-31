import type { Metadata } from "next";
import { AuthUsernameForm } from "@/app/_components/AuthUsernameForm";

export const metadata: Metadata = {
  title: "Sign Up! | TripBud",
};

export default function SignupPage() {
  return <AuthUsernameForm mode="signup" />;
}
