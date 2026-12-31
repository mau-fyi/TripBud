import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TripBud",
  description: "Your budget trip planning buddy",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
