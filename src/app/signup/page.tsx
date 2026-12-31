import type { Metadata } from "next";
import { SignupForm } from "@/app/_components/SignupForm";

export const metadata: Metadata = {
  title: "Sign Up! | TripBud",
};

export default function SignupPage() {
  return <SignupForm />;
}
